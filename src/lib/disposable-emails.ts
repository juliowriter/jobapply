/**
 * Common disposable/temporary email domains.
 * Used to prevent signup with throwaway email addresses.
 */
export const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamail.de",
  "grr.la",
  "tempmail.com",
  "temp-mail.org",
  "temp-mail.io",
  "throwaway.email",
  "throwaway.com",
  "yopmail.com",
  "yopmail.fr",
  "sharklasers.com",
  "guerrillamailblock.com",
  "10minutemail.com",
  "10minutemail.net",
  "minutemail.com",
  "trashmail.com",
  "trashmail.me",
  "trashmail.net",
  "dispostable.com",
  "mailnesia.com",
  "maildrop.cc",
  "fakeinbox.com",
  "mailcatch.com",
  "tempail.com",
  "tempr.email",
  "discard.email",
  "discardmail.com",
  "mailnull.com",
  "spamgourmet.com",
  "mytemp.email",
  "mohmal.com",
  "getnada.com",
  "emailondeck.com",
  "33mail.com",
  "mailforspam.com",
  "spam4.me",
  "binkmail.com",
  "bobmail.info",
  "chammy.info",
  "devnullmail.com",
  "letthemeatspam.com",
  "mailexpire.com",
  "mailzilla.com",
  "nomail.xl.cx",
  "rppkn.com",
  "sharklasers.com",
  "sneakemail.com",
  "spamfree24.org",
  "spamhole.com",
  "spaml.com",
  "tempomail.fr",
  "temporarymail.com",
  "thankdog.com",
  "veryrealemail.com",
  "wetrainbayarea.com",
  "tmail.com",
  "harakirimail.com",
  "jetable.com",
  "jetable.fr.nf",
  "jetable.net",
  "jetable.org",
  "kasmail.com",
  "kurzepost.de",
  "objectmail.com",
  "proxymail.eu",
  "rcpt.at",
  "reallymymail.com",
  "recode.me",
  "recursor.net",
  "regbypass.com",
  "safetymail.info",
  "soodonims.com",
  "spamevader.com",
  "spamspot.com",
  "superrito.com",
  "suremail.info",
  "teleworm.us",
  "tempemail.co.za",
  "tempemail.net",
  "tempinbox.com",
  "tempmaildemo.com",
  "tempmailer.com",
  "tempmailaddress.com",
  "temporaryemail.net",
  "temporaryforwarding.com",
  "temporaryinbox.com",
  "tmpmail.net",
  "tmpmail.org",
  "trashymail.com",
  "trashymail.net",
  "uggsrock.com",
  "wegwerfmail.de",
  "wegwerfmail.net",
  "wh4f.org",
  "yolanda.kr",
  "zoemail.org",
  "mailtemp.info",
  "inboxbear.com",
  "emiltmp.com",
  "burnermail.io",
  "guerrillamail.info",
]);

/**
 * Check if an email domain is a known disposable email provider.
 */
export function isDisposableEmail(email: string): boolean {
  const domain = email.split("@")[1]?.toLowerCase();
  if (!domain) return false;
  return DISPOSABLE_EMAIL_DOMAINS.has(domain);
}

/**
 * Normalize a Gmail address by stripping dots and plus-aliases.
 * Returns the original email if not a Gmail address.
 */
export function normalizeEmail(email: string): string {
  const [localPart, domain] = email.toLowerCase().split("@");
  if (!localPart || !domain) return email.toLowerCase();

  if (domain === "gmail.com" || domain === "googlemail.com") {
    const stripped = localPart.replace(/\./g, "").split("+")[0];
    return `${stripped}@gmail.com`;
  }

  return email.toLowerCase();
}
