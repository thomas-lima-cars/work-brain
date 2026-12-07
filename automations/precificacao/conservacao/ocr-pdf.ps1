# OCR de laudo escaneado com o OCR do proprio Windows (pt-BR), sem instalar nada.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File ocr-pdf.ps1 -Entrada <pasta com .pdf> -Saida <pasta>
#
# Cada <id>.pdf da pasta de entrada vira <id>.txt na saida; o PDF e APAGADO depois.
# Renderiza cada pagina (Windows.Data.Pdf) e reconhece (Windows.Media.Ocr).
#
# A linha do OCR perde o espacamento das colunas do laudo, e o dicionario
# (laudo_sinais.py) parte a clausula em 2+ espacos: "LONGARINA: OK   CAPO: AMASSADO".
# Por isso o vao entre duas palavras maior que 1,2x a altura da linha vira tres
# espacos, imitando o pdftotext -layout.
param([Parameter(Mandatory)][string]$Entrada, [Parameter(Mandatory)][string]$Saida,
      [int]$Largura = 2200)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
[void][Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]
[void][Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
[void][Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
[void][Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
[void][Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]

$metodos = [System.WindowsRuntimeSystemExtensions].GetMethods()
$asTaskOp = ($metodos | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
$asTaskAc = ($metodos | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' })[0]
function Espera($op, [Type]$tipo) {
    $t = $asTaskOp.MakeGenericMethod($tipo).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result
}
function EsperaAcao($ac) { $t = $asTaskAc.Invoke($null, @($ac)); $t.Wait(-1) | Out-Null }

$motor = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new('pt-BR'))
if (-not $motor) { throw 'OCR pt-BR indisponivel' }
New-Item -ItemType Directory -Force $Saida | Out-Null

function Linha($l) {
    $ws = @($l.Words)
    if ($ws.Count -eq 0) { return '' }
    $alt = ($ws | ForEach-Object { $_.BoundingRect.Height } | Measure-Object -Maximum).Maximum
    $sb = [System.Text.StringBuilder]::new($ws[0].Text)
    for ($i = 1; $i -lt $ws.Count; $i++) {
        $vao = $ws[$i].BoundingRect.X - ($ws[$i - 1].BoundingRect.X + $ws[$i - 1].BoundingRect.Width)
        [void]$sb.Append($(if ($vao -gt 1.2 * $alt) { '   ' } else { ' ' }))
        [void]$sb.Append($ws[$i].Text)
    }
    $sb.ToString()
}

foreach ($pdf in Get-ChildItem -LiteralPath $Entrada -Filter *.pdf) {
    $destino = Join-Path $Saida ($pdf.BaseName + '.txt')
    try {
        $arq = Espera ([Windows.Storage.StorageFile]::GetFileFromPathAsync($pdf.FullName)) ([Windows.Storage.StorageFile])
        $doc = Espera ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($arq)) ([Windows.Data.Pdf.PdfDocument])
        $out = [System.Text.StringBuilder]::new()
        for ($p = 0; $p -lt $doc.PageCount; $p++) {
            $pg = $doc.GetPage($p)
            $opc = [Windows.Data.Pdf.PdfPageRenderOptions]::new()
            $opc.DestinationWidth = $Largura
            $st = [Windows.Storage.Streams.InMemoryRandomAccessStream]::new()
            EsperaAcao ($pg.RenderToStreamAsync($st, $opc))
            $dec = Espera ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($st)) ([Windows.Graphics.Imaging.BitmapDecoder])
            $bmp = Espera ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
            $res = Espera ($motor.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
            foreach ($l in $res.Lines) { [void]$out.AppendLine((Linha $l)) }
            [void]$out.Append("`f")
            $bmp.Dispose(); $st.Dispose(); $pg.Dispose()
        }
        [System.IO.File]::WriteAllText($destino, $out.ToString(), [System.Text.UTF8Encoding]::new($false))
        "ok`t$($pdf.BaseName)`t$($doc.PageCount)"
    } catch {
        "erro`t$($pdf.BaseName)`t$($_.Exception.Message -replace '\s+', ' ')"
    } finally {
        Remove-Item -LiteralPath $pdf.FullName -Force -ErrorAction SilentlyContinue
    }
}
