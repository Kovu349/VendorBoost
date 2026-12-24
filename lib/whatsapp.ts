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

// Opens the app that matches the vendor's preferred contact method.
// Phone-based methods use the number; social methods share the store link
// because we don't store usernames yet.
export function openContact(
  phone: string,
  preference: ContactPreference = "whatsapp",
  message = "",
  defaultDialCode?: string | null,
  storeLink = ""
) {
  const shareText = message ? `${message} ${storeLink}`.trim() : storeLink;

  switch (preference) {
    case "sms":
      return Linking.openURL(smsLink(phone, message));
    case "call":
      return Linking.openURL(callLink(phone));
    case "email":
      return Linking.openURL(
        `mailto:?subject=${encodeURIComponent("Contact from VendorBoost")}&body=${encodeURIComponent(shareText)}`
      );
    case "telegram":
      return Linking.openURL(
        `https://t.me/share/url?url=${encodeURIComponent(storeLink)}&text=${encodeURIComponent(message)}`
      );
    case "messenger":
      // Messenger has no universal share link without a Facebook app id,
      // so this opens the Facebook share dialog instead.
      return Linking.openURL(
        `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(storeLink)}`
      );
    case "twitter":
      return Linking.openURL(
        `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`
      );
    default:
      return Linking.openURL(whatsappLink(phone, message, defaultDialCode));
  }
}
