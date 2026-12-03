// ROOT PATH: api/inquiry.js
// POST /api/inquiry  -> booking-inquiry mail to the owner, with a click-to-call button.
// Replaces Web3Forms (plain text only, no buttons). Uses Resend via sendMail().
import { httpError, esc, sendMail, HOTEL, SANS } from './_pay-lib.js';
import { readBody, clientIp, rateLimit } from './_booking-lib.js';

const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'POST') throw httpError(405, 'Method not allowed');
    await rateLimit(`inquiry:ip:${clientIp(req)}`, 10, 600, { failOpen: true });
    const b = readBody(req);
    const d = {
      id: clean(b.id, 30),
      name: clean(b.name, 80),
      phone: clean(b.phone, 20),
      room: clean(b.room, 80),
      checkIn: clean(b.checkIn, 20),
      guests: clean(b.guests, 5),
      status: clean(b.status, 20) || 'New',
      time: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    };
    const digits = d.phone.replace(/\D/g, '').slice(-10);
    if (!d.name || digits.length !== 10) throw httpError(400, 'Naam aur sahi mobile number zaroori hai');

    const tel = `tel:+91${digits}`;
    const wa = `https://wa.me/91${digits}`;
    const to = process.env.BOOKING_NOTIFY_EMAIL || 'shrisitaram6151@gmail.com';
    const row = (k, v) => `<tr><td style="padding:4px 12px 4px 0;color:#7a6a70;font-size:13px;">${k}</td><td style="padding:4px 0;font-size:14px;"><b>${esc(v || '-')}</b></td></tr>`;
    const btn = (href, bg, label) => `<td style="padding-right:10px;"><a href="${href}" style="display:inline-block;background:${bg};color:#fff;text-decoration:none;font-family:${SANS};font-weight:bold;font-size:15px;padding:12px 22px;border-radius:8px;">${label}</a></td>`;

    const html = `<div style="font-family:${SANS};max-width:520px;color:#3b2a30;">
<p style="font-size:16px;margin:0 0 10px;">🚩 <b>New Booking Inquiry</b></p>
<table role="presentation" cellpadding="0" cellspacing="0">
${row('Booking ID', d.id)}${row('Guest', d.name)}${row('Phone', digits)}${row('Room', d.room)}${row('Check-in', d.checkIn)}${row('Guests', d.guests)}${row('Time', d.time)}${row('Status', d.status)}
</table>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:16px 0;"><tr>
${btn(tel, '#1a7f37', `📞 Call ${esc(d.name)}`)}${btn(wa, '#128c7e', '💬 WhatsApp')}
</tr></table>
<p style="font-size:12px;color:#7a6a70;">${esc(HOTEL.nameEn)} · Kripya yatri se jald sampark karein.</p></div>`;
    const text = `New Booking Inquiry ${d.id}\nGuest: ${d.name}\nPhone: ${digits}\nRoom: ${d.room}\nCheck-in: ${d.checkIn}\nGuests: ${d.guests}\nTime: ${d.time}\nCall: +91${digits}`;

    const r = await sendMail({ to, subject: `New Booking: ${d.id} - ${d.name}`, html, text });
    if (!r.ok) throw httpError(502, 'Mail nahi ja saka');
    return res.status(200).json({ success: true });
  } catch (e) {
    if (!e.status || e.status >= 500) console.error('inquiry failed:', e.message);
    return res.status(e.status || 500).json({ success: false, error: e.status && e.status < 500 ? e.message : 'Server error' });
  }
}
