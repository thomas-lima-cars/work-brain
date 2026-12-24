"""Rascunho do e-mail com o manual anexo: email-carteira.eml (abre no Outlook como mensagem não enviada, sem destinatário)."""
import pathlib
from email.message import EmailMessage
A = pathlib.Path(__file__).resolve().parent
URL = 'https://cars2you.app.n8n.cloud/webhook/paineis/carteira'
texto = (A / 'email-carteira.txt').read_text(encoding='utf-8'); assunto, corpo = texto.split('\n\n', 1)
def html(c):
    o = []
    for b in c.strip().split('\n\n'):
        L = b.split('\n')
        if L[0].startswith('- '): o.append('<ul>' + ''.join('<li>' + x[2:] + '</li>' for x in L) + '</ul>')
        elif len(L) > 1 and L[1].startswith('- '): o.append('<p><b>' + L[0] + '</b></p><ul>' + ''.join('<li>' + x[2:] + '</li>' for x in L[1:]) + '</ul>')
        else: o.append('<p>' + '<br>'.join(L) + '</p>')
    return '<html><body style="font-family:Segoe UI,Arial,sans-serif;font-size:11pt;color:#222">' + ''.join(o).replace(URL, f'<a href="{URL}">{URL}</a>') + '</body></html>'
m = EmailMessage(); m['Subject'] = assunto.removeprefix('Assunto: '); m['X-Unsent'] = '1'
m.set_content(corpo); m.add_alternative(html(corpo), subtype='html')
m.add_attachment((A / 'Manual-Carteira-de-Clientes.pdf').read_bytes(), maintype='application', subtype='pdf', filename='Manual-Carteira-de-Clientes.pdf')
(A / 'email-carteira.eml').write_bytes(m.as_bytes()); print('email-carteira.eml', (A / 'email-carteira.eml').stat().st_size // 1024, 'KB')
