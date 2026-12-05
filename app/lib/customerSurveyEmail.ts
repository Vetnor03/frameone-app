import { CONTACT_EMAIL } from '@/app/lib/contactEmail'
import { Resend } from 'resend'

export async function sendCustomerSurveyConfirmation(email: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    console.error('[customer-survey] Confirmation unavailable: RESEND_API_KEY missing.')
    return false
  }

  const subject = 'Takk for at du svarte på RE:MIND-undersøkelsen!'
  const paragraphs = [
    'Tusen takk for at du tok deg tid til å svare på undersøkelsen vår. Svarene dine er registrert og hjelper oss med å utvikle RE:MIND videre.',
    'Som takk får du et ekstra innlegg gratis ved ditt første kjøp av RE:MIND.',
    'Fordelen er registrert på e-postadressen du brukte i undersøkelsen. Du trenger ikke gjøre noe mer nå. Det er ingen kjøpsplikt.',
  ]
  const text = ['Hei!', '', ...paragraphs.flatMap(p => [p, '']), 'Hilsen', 'Vetle', 'RE:MIND', '', 'Har du spørsmål? Svar gjerne på denne e-posten.'].join('\n')
  const html = [
    '<div lang="nb" style="font-family:Arial,Helvetica,sans-serif;background:#f3f1ec;padding:32px 12px;color:#242522">',
    '<div style="margin:0 auto;max-width:540px;background:#fcfbf8;border:1px solid #e2e0d9;border-radius:16px;padding:30px">',
    '<p style="font-size:18px;font-weight:600;letter-spacing:.15em;margin:0 0 28px">RE:MIND</p>',
    '<h1 style="font-size:26px;line-height:1.2;font-weight:500;letter-spacing:-.03em">Takk for hjelpen!</h1>',
    '<p>Hei!</p>',
    '<p style="line-height:1.65">' + paragraphs[0] + '</p>',
    '<div style="background:#e4e9df;border:1px solid #c9d2c6;border-radius:12px;padding:16px;line-height:1.65"><strong>' + paragraphs[1] + '</strong></div>',
    '<p style="line-height:1.65">' + paragraphs[2] + '</p>',
    '<p style="line-height:1.65;margin-top:24px">Hilsen<br>Vetle<br>RE:MIND</p>',
    '<p style="border-top:1px solid #e2e0d9;padding-top:16px;font-size:12px;color:#65665e">Har du spørsmål? Svar gjerne på denne e-posten.</p>',
    '</div></div>',
  ].join('')

  try {
    const { data, error } = await new Resend(apiKey).emails.send({
      from: 'RE:MIND <login@re-mind.no>',
      to: [email],
      replyTo: CONTACT_EMAIL,
      subject,
      text,
      html,
    })
    if (error || !data?.id) {
      console.error('[customer-survey] Confirmation email failed.')
      return false
    }
    return true
  } catch {
    console.error('[customer-survey] Confirmation email failed.')
    return false
  }
}
