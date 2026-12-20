import { Linking, Platform } from "react-native";

export type ContactPreference = "whatsapp" | "sms" | "call" | "messenger" | "telegram" | "email" | "twitter";

// Keep only digits (and optional dial code fallback when a local number starts with 0)
function formatDigitsForChat(phone: string, defaultDialCode?: string | null) {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0") && defaultDialCode) {
    const dialDigits = defaultDialCode.replace(/\D/g, "");
    if (dialDigits) {
      digits = dialDigits + digits.slice(1);
    }
  }
  return digits;
}

// Turns a phone number into a WhatsApp chat link.
export function whatsappLink(
  phone: string,
  message = "",
  defaultDialCode?: string | null
) {
  const digits = formatDigitsForChat(phone, defaultDialCode);
  const text = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${digits}${text}`;
}

// Turns a phone number into a native SMS link (works in every country).
export function smsLink(phone: string, message = "") {
  const cleanPhone = phone.replace(/[^\d+]/g, "");
  if (!message) return `sms:${cleanPhone}`;
  const sep = Platform.OS === "ios" ? "&" : "?";
  return `sms:${cleanPhone}${sep}body=${encodeURIComponent(message)}`;
}

// Turns a phone number into a phone call link.
export function callLink(phone: string) {
  const cleanPhone = phone.replace(/[^\d+]/g, "");
  return `tel:${cleanPhone}`;
}

// Opens WhatsApp, SMS, Phone Call, Messenger, Telegram, Email, or Twitter depending on the vendor's preference.
// Messenger, Telegram, and Twitter don't use phone numbers — they open the store link instead.
export function openContact(
  phone: string,
  preference: ContactPreference = "whatsapp",
  message = "",
  defaultDialCode?: string | null,
  storeLink = ""
) {
  if (preference === "sms") {
    return Linking.openURL(smsLink(phone, message));
  }
  if (preference === "call") {
    return Linking.openURL(callLink(phone));
  }
  if (preference === "email") {
    return Linking.openURL(
      `mailto:?subject=Contact%20from%20VendorBoost&body=${encodeURIComponent(message || "")}`
    );
  }
  if (preference === "twitter") {
    // Twitter/X intent to share the store link
    return Linking.openURL(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(
        `Check out my store on VendorBoost: ${storeLink}`
      )}`
    );
  }
  if (preference === "messenger" || preference === "telegram") {
    // These need a username, not a phone number — copy the store link instead
    if (storeLink) {
      return Linking.openURL(`https://wa.me/?text=${encodeURIComponent(storeLink)}`);
    }
    return Linking.openURL(whatsappLink(phone, message, defaultDialCode));
  }
  return Linking.openURL(whatsappLink(phone, message, defaultDialCode));
}
