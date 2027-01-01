// Cole em https://script.google.com e implante como "App da Web"
// (Executar como: Eu · Quem pode acessar: Qualquer pessoa).
// Troque a chave abaixo por um texto longo seu SÓ no Google, nunca aqui no GitHub.
const CHAVE = 'TROQUE_ESTA_CHAVE';

function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  if (CHAVE === 'TROQUE_ESTA_CHAVE' || d.key !== CHAVE) return ContentService.createTextOutput('negado');
  MailApp.sendEmail(d.to, d.subject, d.text, { name: 'Arena Strike' });
  return ContentService.createTextOutput('ok');
}
