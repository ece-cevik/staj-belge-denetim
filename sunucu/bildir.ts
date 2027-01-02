import nodemailer from 'nodemailer';
import { calistir, ekle, kayitSonrasi, simdi, tek } from './veri';

const posta = process.env.SMTP_URL ? nodemailer.createTransport(process.env.SMTP_URL) : null;
const kimden = process.env.EPOSTA_KIMDEN ?? 'BAÜN Bilgisayar Mühendisliği Staj Sistemi <staj@example.com>';
const tg = process.env.TELEGRAM_BOT_TOKEN;
export const kanallar = { eposta: !!posta, telegram: !!tg };

export async function epostaGonder(kime: string, konu: string, metin: string, ek?: { ad: string; veri: Buffer }): Promise<string> {
  if (!posta) return 'E-posta sunucusu ayarlı değil, dosya kaydedildi';
  // example.com adresleri sahte hesaplardır, onlara gönderim yapılmaz.
  if (/@example\.com$/i.test(kime)) return 'Sahte adres, gönderilmedi';
  try {
    await posta.sendMail({ from: kimden, to: kime, subject: konu, text: metin, attachments: ek ? [{ filename: ek.ad, content: ek.veri }] : [] });
    return 'Gönderildi';
  } catch (e) {
    console.error('e-posta', (e as Error).message);
    return 'Gönderilemedi';
  }
}

/** Site içi bildirimi yazar; açık olan e-posta ve Telegram kanallarına da iletir. */
export async function bildir(kullanici: number, baslik: string, metin: string, baglanti: string) {
  await ekle('INSERT INTO bildirim (kullanici, baslik, metin, baglanti, tarih) VALUES (?, ?, ?, ?, ?)', kullanici, baslik, metin, baglanti, simdi());
  await calistir('DELETE FROM bildirim WHERE kullanici = ? AND id NOT IN (SELECT id FROM bildirim WHERE kullanici = ? ORDER BY id DESC LIMIT 200)', kullanici, kullanici);
  const k = await tek('SELECT eposta, eposta_bildirim, telegram FROM kullanici WHERE id = ?', kullanici);
  if (!k) return;
  if (k.eposta_bildirim && posta) kayitSonrasi(() => epostaGonder(k.eposta, baslik, metin));
  if (k.telegram && tg)
    kayitSonrasi(() => fetch(`https://api.telegram.org/bot${tg}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: k.telegram, text: `${baslik}\n${metin}` }), signal: AbortSignal.timeout(10000),
    }).catch(() => console.error('telegram gönderilemedi')));
}
