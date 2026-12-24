// Everything that changes from one country to another lives in this ONE file.
// To add a new country later: add its code to WORLD_COUNTRIES.
// No screen needs to be edited.
//
// Important: this is the BUSINESS's country (chosen in business setup and saved
// in the database), not where the phone physically is.
//
// Country and currency are INDEPENDENT settings. Picking any country does not
// force a currency change — currency is a separate field on the profiles table.

import * as Localization from "expo-localization";

export type CountryCode = string;

// The brand colors that change with the country.
// (Grays, text colors and status colors stay the same everywhere.)
export type CountryTheme = {
  primary: string; // buttons, active tab, links
  primaryPressed: string; // same color, a bit darker, for pressed states
  primarySoft: string; // very light tint for backgrounds
  accent: string; // small touches
  background: string; // screen background
};

export type CountryConfig = {
  code: CountryCode;
  name: string;
  flag: string;
  currency: string; // ISO currency code: "NGN", "USD", ...
  currencySymbol: string; // for short labels like "Price (₦)"
  locale: string; // how numbers and dates are written: "en-NG", "it-IT", ...
  dialCode: string; // international phone prefix
  // Placeholder EXAMPLES only. They are never used to validate what someone types.
  examples: {
    fullName: string;
    businessName: string;
    phone: string;
  };
  theme: CountryTheme;
};

// A lighter weight entry for the world picker. Currency is optional because
// currency is a separate setting — picking a country never forces a currency.
export type WorldCountry = {
  code: CountryCode;
  name: string;
  flag: string;
  currency?: string; // ISO currency code if known, otherwise undefined
  dialCode: string; // international phone prefix (e.g. "+1", "+44", "+55")
};

// ---- Themes ----
// Inspired by each flag, but kept calm so the app still looks like VendorBoost.
// Every primary color has at least 4.5:1 contrast with white text.

const nigeriaTheme: CountryTheme = {
  primary: "#1F7A1F",
  primaryPressed: "#17601A",
  primarySoft: "#EAF7EA",
  accent: "#1F7A1F",
  background: "#F8FAF8", // the exact background the app uses today
};

// The US and UK share the same navy-and-red idea for now.
const navyRedTheme: CountryTheme = {
  primary: "#1E3A8A",
  primaryPressed: "#152C6B",
  primarySoft: "#E8EEFA",
  accent: "#B91C1C",
  background: "#F8FAFC",
};

const italyTheme: CountryTheme = {
  primary: "#007A3D",
  primaryPressed: "#005F30",
  primarySoft: "#E6F4EC",
  accent: "#CD212A",
  background: "#F8FAF8",
};

// ---- Detailed configs for the 4 countries with custom themes ----

export const COUNTRIES: Record<string, CountryConfig> = {
  NG: {
    code: "NG",
    name: "Nigeria",
    flag: "🇳🇬",
    currency: "NGN",
    currencySymbol: "₦",
    locale: "en-NG",
    dialCode: "+234",
    examples: {
      fullName: "e.g. Ada Okafor",
      businessName: "e.g. Ada's Fabrics",
      phone: "+234 801 234 5678",
    },
    theme: nigeriaTheme,
  },
  US: {
    code: "US",
    name: "United States",
    flag: "🇺🇸",
    currency: "USD",
    currencySymbol: "$",
    locale: "en-US",
    dialCode: "+1",
    examples: {
      fullName: "e.g. John Smith",
      businessName: "e.g. Smith Candle Co.",
      phone: "+1 212 555 0123",
    },
    theme: navyRedTheme,
  },
  GB: {
    code: "GB",
    name: "United Kingdom",
    flag: "🇬🇧",
    currency: "GBP",
    currencySymbol: "£",
    locale: "en-GB",
    dialCode: "+44",
    examples: {
      fullName: "e.g. Oliver Smith",
      businessName: "e.g. The Corner Bakery",
      phone: "+44 7700 900123",
    },
    theme: navyRedTheme,
  },
  IT: {
    code: "IT",
    name: "Italy",
    flag: "🇮🇹",
    currency: "EUR",
    currencySymbol: "€",
    locale: "it-IT",
    dialCode: "+39",
    examples: {
      fullName: "e.g. Luca Rossi",
      businessName: "e.g. Bottega Rossi",
      phone: "+39 312 345 6789",
    },
    theme: italyTheme,
  },
};

// ---- World country list for the picker ----
// ISO 3166-1 alpha-2 codes with flag emojis and (where known) currency.
// Currency is optional: picking a country never forces a currency change.

export const WORLD_COUNTRIES: WorldCountry[] = [
  // North America
  { code: "US", name: "United States", flag: "🇺🇸", currency: "USD", dialCode: "+1" },
  { code: "CA", name: "Canada", flag: "🇨🇦", currency: "CAD", dialCode: "+1" },
  { code: "MX", name: "Mexico", flag: "🇲🇽", currency: "MXN", dialCode: "+52" },
  { code: "JM", name: "Jamaica", flag: "🇯🇲", currency: "JMD", dialCode: "+1" },
  { code: "DO", name: "Dominican Republic", flag: "🇩🇴", currency: "DOP", dialCode: "+1" },
  { code: "HT", name: "Haiti", flag: "🇭🇹", currency: "HTG", dialCode: "+509" },
  { code: "CU", name: "Cuba", flag: "🇨🇺", currency: "CUP", dialCode: "+53" },
  { code: "BB", name: "Barbados", flag: "🇧🇧", currency: "BBD", dialCode: "+1" },
  { code: "TT", name: "Trinidad and Tobago", flag: "🇹🇹", currency: "TTD", dialCode: "+1" },
  { code: "BS", name: "Bahamas", flag: "🇧🇸", currency: "BSD", dialCode: "+1" },

  // South America
  { code: "BR", name: "Brazil", flag: "🇧🇷", currency: "BRL", dialCode: "+55" },
  { code: "AR", name: "Argentina", flag: "🇦🇷", currency: "ARS", dialCode: "+54" },
  { code: "CO", name: "Colombia", flag: "🇨🇴", currency: "COP", dialCode: "+57" },
  { code: "CL", name: "Chile", flag: "🇨🇱", currency: "CLP", dialCode: "+56" },
  { code: "PE", name: "Peru", flag: "🇵🇪", currency: "PEN", dialCode: "+51" },
  { code: "VE", name: "Venezuela", flag: "🇻🇪", currency: "VES", dialCode: "+58" },
  { code: "EC", name: "Ecuador", flag: "🇪🇨", currency: "USD", dialCode: "+593" },
  { code: "UY", name: "Uruguay", flag: "🇺🇾", currency: "UYU", dialCode: "+598" },
  { code: "PY", name: "Paraguay", flag: "🇵🇾", currency: "PYG", dialCode: "+595" },
  { code: "BO", name: "Bolivia", flag: "🇧🇴", currency: "BOB", dialCode: "+591" },
  { code: "GY", name: "Guyana", flag: "🇬🇾", currency: "GYD", dialCode: "+592" },
  { code: "SR", name: "Suriname", flag: "🇸🇷", currency: "SRD", dialCode: "+597" },

  // Europe
  { code: "GB", name: "United Kingdom", flag: "🇬🇧", currency: "GBP", dialCode: "+44" },
  { code: "DE", name: "Germany", flag: "🇩🇪", currency: "EUR", dialCode: "+49" },
  { code: "FR", name: "France", flag: "🇫🇷", currency: "EUR", dialCode: "+33" },
  { code: "IT", name: "Italy", flag: "🇮🇹", currency: "EUR", dialCode: "+39" },
  { code: "ES", name: "Spain", flag: "🇪🇸", currency: "EUR", dialCode: "+34" },
  { code: "NL", name: "Netherlands", flag: "🇳🇱", currency: "EUR", dialCode: "+31" },
  { code: "BE", name: "Belgium", flag: "🇧🇪", currency: "EUR", dialCode: "+32" },
  { code: "CH", name: "Switzerland", flag: "🇨🇭", currency: "CHF", dialCode: "+41" },
  { code: "AT", name: "Austria", flag: "🇦🇹", currency: "EUR", dialCode: "+43" },
  { code: "SE", name: "Sweden", flag: "🇸🇪", currency: "SEK", dialCode: "+46" },
  { code: "NO", name: "Norway", flag: "🇳🇴", currency: "NOK", dialCode: "+47" },
  { code: "DK", name: "Denmark", flag: "🇩🇰", currency: "DKK", dialCode: "+45" },
  { code: "FI", name: "Finland", flag: "🇫🇮", currency: "EUR", dialCode: "+358" },
  { code: "PL", name: "Poland", flag: "🇵🇱", currency: "PLN", dialCode: "+48" },
  { code: "CZ", name: "Czech Republic", flag: "🇨🇿", currency: "CZK", dialCode: "+420" },
  { code: "GR", name: "Greece", flag: "🇬🇷", currency: "EUR", dialCode: "+30" },
  { code: "PT", name: "Portugal", flag: "🇵🇹", currency: "EUR", dialCode: "+351" },
  { code: "IE", name: "Ireland", flag: "🇮🇪", currency: "EUR", dialCode: "+353" },
  { code: "IS", name: "Iceland", flag: "🇮🇸", currency: "ISK", dialCode: "+354" },
  { code: "RU", name: "Russia", flag: "🇷🇺", currency: "RUB", dialCode: "+7" },
  { code: "TR", name: "Turkey", flag: "🇹🇷", currency: "TRY", dialCode: "+90" },
  { code: "UA", name: "Ukraine", flag: "🇺🇦", currency: "UAH", dialCode: "+380" },
  { code: "LI", name: "Liechtenstein", flag: "🇱🇮", currency: "CHF", dialCode: "+423" },
  { code: "MC", name: "Monaco", flag: "🇲🇨", currency: "EUR", dialCode: "+377" },
  { code: "SM", name: "San Marino", flag: "🇸🇲", currency: "EUR", dialCode: "+378" },
  { code: "VA", name: "Vatican City", flag: "🇻🇦", currency: "EUR", dialCode: "+378" },

  // Africa
  { code: "NG", name: "Nigeria", flag: "🇳🇬", currency: "NGN", dialCode: "+234" },
  { code: "ZA", name: "South Africa", flag: "🇿🇦", currency: "ZAR", dialCode: "+27" },
  { code: "EG", name: "Egypt", flag: "🇪🇬", currency: "EGP", dialCode: "+20" },
  { code: "KE", name: "Kenya", flag: "🇰🇪", currency: "KES", dialCode: "+254" },
  { code: "ET", name: "Ethiopia", flag: "🇪🇹", currency: "ETB", dialCode: "+251" },
  { code: "GH", name: "Ghana", flag: "🇬🇭", currency: "GHS", dialCode: "+233" },
  { code: "MA", name: "Morocco", flag: "🇲🇦", currency: "MAD", dialCode: "+212" },
  { code: "TN", name: "Tunisia", flag: "🇹🇳", currency: "TND", dialCode: "+216" },
  { code: "DZ", name: "Algeria", flag: "🇩🇿", currency: "DZD", dialCode: "+213" },
  { code: "CM", name: "Cameroon", flag: "🇨🇲", currency: "XAF", dialCode: "+237" },
  { code: "UG", name: "Uganda", flag: "🇺🇬", currency: "UGX", dialCode: "+256" },
  { code: "TZ", name: "Tanzania", flag: "🇹🇿", currency: "TZS", dialCode: "+255" },
  { code: "RW", name: "Rwanda", flag: "🇷🇼", currency: "RWF", dialCode: "+250" },
  { code: "BW", name: "Botswana", flag: "🇧🇼", currency: "BWP", dialCode: "+267" },
  { code: "NA", name: "Namibia", flag: "🇳🇦", currency: "NAD", dialCode: "+264" },
  { code: "MZ", name: "Mozambique", flag: "🇲🇿", currency: "MZN", dialCode: "+258" },
  { code: "ZW", name: "Zimbabwe", flag: "🇿🇼", currency: "ZWL", dialCode: "+263" },
  { code: "ZM", name: "Zambia", flag: "🇿🇲", currency: "ZMW", dialCode: "+260" },
  { code: "MW", name: "Malawi", flag: "🇲🇼", currency: "MWK", dialCode: "+265" },
  { code: "MG", name: "Madagascar", flag: "🇲🇬", currency: "MGA", dialCode: "+261" },
  { code: "MU", name: "Mauritius", flag: "🇲🇺", currency: "MUR", dialCode: "+230" },
  { code: "SC", name: "Seychelles", flag: "🇸🇨", currency: "SCR", dialCode: "+248" },
  { code: "CV", name: "Cape Verde", flag: "🇨🇻", currency: "CVE", dialCode: "+238" },
  { code: "SN", name: "Senegal", flag: "🇸🇳", currency: "XOF", dialCode: "+221" },
  { code: "CI", name: "Ivory Coast", flag: "🇨🇮", currency: "XOF", dialCode: "+225" },
  { code: "BF", name: "Burkina Faso", flag: "🇧🇫", currency: "XOF", dialCode: "+226" },
  { code: "ML", name: "Mali", flag: "🇲🇱", currency: "XOF", dialCode: "+223" },
  { code: "NE", name: "Niger", flag: "🇳🇪", currency: "XOF", dialCode: "+227" },
  { code: "TG", name: "Togo", flag: "🇹🇬", currency: "XOF", dialCode: "+228" },
  { code: "BJ", name: "Benin", flag: "🇧🇯", currency: "XOF", dialCode: "+229" },
  { code: "GW", name: "Guinea-Bissau", flag: "🇬🇼", currency: "XOF", dialCode: "+245" },
  { code: "LR", name: "Liberia", flag: "🇱🇷", currency: "LRD", dialCode: "+231" },
  { code: "SL", name: "Sierra Leone", flag: "🇸🇱", currency: "SLL", dialCode: "+232" },
  { code: "GQ", name: "Equatorial Guinea", flag: "🇬🇶", currency: "XAF", dialCode: "+240" },
  { code: "CF", name: "Central African Republic", flag: "🇨🇫", currency: "XAF", dialCode: "+236" },
  { code: "CG", name: "Republic of the Congo", flag: "🇨🇬", currency: "XAF", dialCode: "+242" },
  { code: "GA", name: "Gabon", flag: "🇬🇦", currency: "XAF", dialCode: "+241" },
  { code: "TD", name: "Chad", flag: "🇹🇩", currency: "XAF", dialCode: "+235" },
  { code: "SD", name: "Sudan", flag: "🇸🇩", currency: "SDG", dialCode: "+249" },
  { code: "SS", name: "South Sudan", flag: "🇸🇸", currency: "SSP", dialCode: "+211" },
  { code: "ER", name: "Eritrea", flag: "🇪🇷", currency: "ERN", dialCode: "+291" },
  { code: "DJ", name: "Djibouti", flag: "🇩🇯", currency: "DJF", dialCode: "+253" },
  { code: "SO", name: "Somalia", flag: "🇸🇴", currency: "SOS", dialCode: "+252" },
  { code: "LY", name: "Libya", flag: "🇱🇾", currency: "LYD", dialCode: "+218" },
  { code: "MR", name: "Mauritania", flag: "🇲🇷", currency: "MRU", dialCode: "+222" },

  // Asia
  { code: "CN", name: "China", flag: "🇨🇳", currency: "CNY", dialCode: "+86" },
  { code: "JP", name: "Japan", flag: "🇯🇵", currency: "JPY", dialCode: "+81" },
  { code: "KR", name: "South Korea", flag: "🇰🇷", currency: "KRW", dialCode: "+82" },
  { code: "IN", name: "India", flag: "🇮🇳", currency: "INR", dialCode: "+91" },
  { code: "ID", name: "Indonesia", flag: "🇮🇩", currency: "IDR", dialCode: "+62" },
  { code: "TH", name: "Thailand", flag: "🇹🇭", currency: "THB", dialCode: "+66" },
  { code: "VN", name: "Vietnam", flag: "🇻🇳", currency: "VND", dialCode: "+84" },
  { code: "PH", name: "Philippines", flag: "🇵🇭", currency: "PHP", dialCode: "+63" },
  { code: "MY", name: "Malaysia", flag: "🇲🇾", currency: "MYR", dialCode: "+60" },
  { code: "SG", name: "Singapore", flag: "🇸🇬", currency: "SGD", dialCode: "+65" },
  { code: "TW", name: "Taiwan", flag: "🇹🇼", currency: "TWD", dialCode: "+886" },
  { code: "HK", name: "Hong Kong", flag: "🇭🇰", currency: "HKD", dialCode: "+852" },
  { code: "KH", name: "Cambodia", flag: "🇰🇭", currency: "KHR", dialCode: "+855" },
  { code: "LA", name: "Laos", flag: "🇱🇦", currency: "LAK", dialCode: "+856" },
  { code: "MM", name: "Myanmar", flag: "🇲🇲", currency: "MMK", dialCode: "+95" },
  { code: "BN", name: "Brunei", flag: "🇧🇳", currency: "BND", dialCode: "+673" },
  { code: "TL", name: "Timor-Leste", flag: "🇹🇱", currency: "USD", dialCode: "+670" },
  { code: "MN", name: "Mongolia", flag: "🇲🇳", currency: "MNT", dialCode: "+976" },
  { code: "NP", name: "Nepal", flag: "🇳🇵", currency: "NPR", dialCode: "+977" },
  { code: "BT", name: "Bhutan", flag: "🇧🇹", currency: "BTN", dialCode: "+975" },
  { code: "LK", name: "Sri Lanka", flag: "🇱🇰", currency: "LKR", dialCode: "+94" },
  { code: "MV", name: "Maldives", flag: "🇲🇻", currency: "MVR", dialCode: "+960" },
  { code: "PK", name: "Pakistan", flag: "🇵🇰", currency: "PKR", dialCode: "+92" },
  { code: "BD", name: "Bangladesh", flag: "🇧🇩", currency: "BDT", dialCode: "+880" },
  { code: "AF", name: "Afghanistan", flag: "🇦🇫", currency: "AFN", dialCode: "+93" },
  { code: "IR", name: "Iran", flag: "🇮🇷", currency: "IRR", dialCode: "+98" },
  { code: "IQ", name: "Iraq", flag: "🇮🇶", currency: "IQD", dialCode: "+964" },
  { code: "SA", name: "Saudi Arabia", flag: "🇸🇦", currency: "SAR", dialCode: "+966" },
  { code: "AE", name: "United Arab Emirates", flag: "🇦🇪", currency: "AED", dialCode: "+971" },
  { code: "QA", name: "Qatar", flag: "🇶🇦", currency: "QAR", dialCode: "+974" },
  { code: "KW", name: "Kuwait", flag: "🇰🇼", currency: "KWD", dialCode: "+965" },
  { code: "OM", name: "Oman", flag: "🇴🇲", currency: "OMR", dialCode: "+968" },
  { code: "BH", name: "Bahrain", flag: "🇧🇭", currency: "BHD", dialCode: "+973" },
  { code: "YE", name: "Yemen", flag: "🇾🇪", currency: "YER", dialCode: "+967" },
  { code: "JO", name: "Jordan", flag: "🇯🇴", currency: "JOD", dialCode: "+962" },
  { code: "LB", name: "Lebanon", flag: "🇱🇧", currency: "LBP", dialCode: "+961" },
  { code: "SY", name: "Syria", flag: "🇸🇾", currency: "SYP", dialCode: "+963" },
  { code: "IL", name: "Israel", flag: "🇮🇱", currency: "ILS", dialCode: "+972" },
  { code: "PS", name: "Palestine", flag: "🇵🇸", currency: "ILS", dialCode: "+970" },
  { code: "KZ", name: "Kazakhstan", flag: "🇰🇿", currency: "KZT", dialCode: "+7" },
  { code: "UZ", name: "Uzbekistan", flag: "🇺🇿", currency: "UZS", dialCode: "+998" },
  { code: "TM", name: "Turkmenistan", flag: "🇹🇲", currency: "TMT", dialCode: "+993" },
  { code: "TJ", name: "Tajikistan", flag: "🇹🇯", currency: "TJS", dialCode: "+992" },
  { code: "KG", name: "Kyrgyzstan", flag: "🇰🇬", currency: "KGS", dialCode: "+996" },
  { code: "GE", name: "Georgia", flag: "🇬🇪", currency: "GEL", dialCode: "+995" },
  { code: "AM", name: "Armenia", flag: "🇦🇲", currency: "AMD", dialCode: "+374" },
  { code: "AZ", name: "Azerbaijan", flag: "🇦🇿", currency: "AZN", dialCode: "+994" },

  // Oceania
  { code: "AU", name: "Australia", flag: "🇦🇺", currency: "AUD", dialCode: "+61" },
  { code: "NZ", name: "New Zealand", flag: "🇳🇿", currency: "NZD", dialCode: "+64" },
  { code: "FJ", name: "Fiji", flag: "🇫🇯", currency: "FJD", dialCode: "+679" },
  { code: "PG", name: "Papua New Guinea", flag: "🇵🇬", currency: "PGK", dialCode: "+675" },
  { code: "SB", name: "Solomon Islands", flag: "🇸🇧", currency: "SBD", dialCode: "+677" },
  { code: "VU", name: "Vanuatu", flag: "🇻🇺", currency: "VUV", dialCode: "+678" },
  { code: "NC", name: "New Caledonia", flag: "🇳🇨", currency: "XPF", dialCode: "+687" },
  { code: "PF", name: "French Polynesia", flag: "🇵🇫", currency: "XPF", dialCode: "+689" },
  { code: "WS", name: "Samoa", flag: "🇼🇸", currency: "WST", dialCode: "+685" },
  { code: "TO", name: "Tonga", flag: "🇹🇴", currency: "TOP", dialCode: "+676" },
  { code: "KI", name: "Kiribati", flag: "🇰🇮", currency: "AUD", dialCode: "+686" },
  { code: "TV", name: "Tuvalu", flag: "🇹🇻", currency: "AUD", dialCode: "+688" },
  { code: "NR", name: "Nauru", flag: "🇳🇷", currency: "AUD", dialCode: "+674" },
  { code: "PW", name: "Palau", flag: "🇵🇼", currency: "USD", dialCode: "+680" },
  { code: "FM", name: "Micronesia", flag: "🇫🇲", currency: "USD", dialCode: "+691" },
  { code: "MH", name: "Marshall Islands", flag: "🇲🇭", currency: "USD", dialCode: "+692" },
];

export type CurrencyOption = {
  code: string;
  name: string;
  symbol: string;
};

// Every currency used by the countries in WORLD_COUNTRIES.
// Screens can also fetch live rows from Supabase and fall back to this list.
export const SUPPORTED_CURRENCIES: CurrencyOption[] = [
  { code: "NGN", name: "Nigerian Naira", symbol: "₦" },
  { code: "USD", name: "US Dollar", symbol: "$" },
  { code: "GBP", name: "British Pound", symbol: "£" },
  { code: "EUR", name: "Euro", symbol: "€" },
  { code: "AED", name: "UAE Dirham", symbol: "د.إ" },
  { code: "AFN", name: "Afghan Afghani", symbol: "؋" },
  { code: "AMD", name: "Armenian Dram", symbol: "֏" },
  { code: "ARS", name: "Argentine Peso", symbol: "ARS" },
  { code: "AUD", name: "Australian Dollar", symbol: "A$" },
  { code: "AZN", name: "Azerbaijani Manat", symbol: "₼" },
  { code: "BBD", name: "Barbadian Dollar", symbol: "Bds$" },
  { code: "BDT", name: "Bangladeshi Taka", symbol: "৳" },
  { code: "BHD", name: "Bahraini Dinar", symbol: ".د.ب" },
  { code: "BND", name: "Brunei Dollar", symbol: "B$" },
  { code: "BOB", name: "Bolivian Boliviano", symbol: "Bs." },
  { code: "BRL", name: "Brazilian Real", symbol: "R$" },
  { code: "BSD", name: "Bahamian Dollar", symbol: "B$" },
  { code: "BTN", name: "Bhutanese Ngultrum", symbol: "Nu." },
  { code: "BWP", name: "Botswana Pula", symbol: "P" },
  { code: "CAD", name: "Canadian Dollar", symbol: "CA$" },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF" },
  { code: "CLP", name: "Chilean Peso", symbol: "CLP$" },
  { code: "CNY", name: "Chinese Yuan", symbol: "¥" },
  { code: "COP", name: "Colombian Peso", symbol: "COL$" },
  { code: "CUP", name: "Cuban Peso", symbol: "CUP" },
  { code: "CVE", name: "Cape Verdean Escudo", symbol: "CVE" },
  { code: "CZK", name: "Czech Koruna", symbol: "Kč" },
  { code: "DJF", name: "Djiboutian Franc", symbol: "Fdj" },
  { code: "DKK", name: "Danish Krone", symbol: "kr" },
  { code: "DOP", name: "Dominican Peso", symbol: "RD$" },
  { code: "DZD", name: "Algerian Dinar", symbol: "دج" },
  { code: "EGP", name: "Egyptian Pound", symbol: "E£" },
  { code: "ERN", name: "Eritrean Nakfa", symbol: "Nfk" },
  { code: "ETB", name: "Ethiopian Birr", symbol: "Br" },
  { code: "FJD", name: "Fijian Dollar", symbol: "FJ$" },
  { code: "GEL", name: "Georgian Lari", symbol: "₾" },
  { code: "GHS", name: "Ghanaian Cedi", symbol: "₵" },
  { code: "GYD", name: "Guyanese Dollar", symbol: "GY$" },
  { code: "HKD", name: "Hong Kong Dollar", symbol: "HK$" },
  { code: "HTG", name: "Haitian Gourde", symbol: "G" },
  { code: "IDR", name: "Indonesian Rupiah", symbol: "Rp" },
  { code: "ILS", name: "Israeli New Shekel", symbol: "₪" },
  { code: "INR", name: "Indian Rupee", symbol: "₹" },
  { code: "IQD", name: "Iraqi Dinar", symbol: "ع.د" },
  { code: "IRR", name: "Iranian Rial", symbol: "﷼" },
  { code: "ISK", name: "Icelandic Króna", symbol: "kr" },
  { code: "JMD", name: "Jamaican Dollar", symbol: "J$" },
  { code: "JOD", name: "Jordanian Dinar", symbol: "JD" },
  { code: "JPY", name: "Japanese Yen", symbol: "¥" },
  { code: "KES", name: "Kenyan Shilling", symbol: "KSh" },
  { code: "KGS", name: "Kyrgyzstani Som", symbol: "с" },
  { code: "KHR", name: "Cambodian Riel", symbol: "៛" },
  { code: "KRW", name: "South Korean Won", symbol: "₩" },
  { code: "KWD", name: "Kuwaiti Dinar", symbol: "KD" },
  { code: "KZT", name: "Kazakhstani Tenge", symbol: "₸" },
  { code: "LAK", name: "Lao Kip", symbol: "₭" },
  { code: "LBP", name: "Lebanese Pound", symbol: "L£" },
  { code: "LKR", name: "Sri Lankan Rupee", symbol: "Rs" },
  { code: "LRD", name: "Liberian Dollar", symbol: "L$" },
  { code: "LYD", name: "Libyan Dinar", symbol: "LD" },
  { code: "MAD", name: "Moroccan Dirham", symbol: "MAD" },
  { code: "MGA", name: "Malagasy Ariary", symbol: "Ar" },
  { code: "MMK", name: "Myanmar Kyat", symbol: "K" },
  { code: "MNT", name: "Mongolian Tögrög", symbol: "₮" },
  { code: "MRU", name: "Mauritanian Ouguiya", symbol: "UM" },
  { code: "MUR", name: "Mauritian Rupee", symbol: "₨" },
  { code: "MVR", name: "Maldivian Rufiyaa", symbol: "Rf" },
  { code: "MWK", name: "Malawian Kwacha", symbol: "MK" },
  { code: "MXN", name: "Mexican Peso", symbol: "MX$" },
  { code: "MYR", name: "Malaysian Ringgit", symbol: "RM" },
  { code: "MZN", name: "Mozambican Metical", symbol: "MT" },
  { code: "NAD", name: "Namibian Dollar", symbol: "N$" },
  { code: "NOK", name: "Norwegian Krone", symbol: "kr" },
  { code: "NPR", name: "Nepalese Rupee", symbol: "₨" },
  { code: "NZD", name: "New Zealand Dollar", symbol: "NZ$" },
  { code: "OMR", name: "Omani Rial", symbol: "OMR" },
  { code: "PEN", name: "Peruvian Sol", symbol: "S/" },
  { code: "PGK", name: "Papua New Guinean Kina", symbol: "K" },
  { code: "PHP", name: "Philippine Peso", symbol: "₱" },
  { code: "PKR", name: "Pakistani Rupee", symbol: "₨" },
  { code: "PLN", name: "Polish Złoty", symbol: "zł" },
  { code: "PYG", name: "Paraguayan Guaraní", symbol: "₲" },
  { code: "QAR", name: "Qatari Riyal", symbol: "QR" },
  { code: "RUB", name: "Russian Ruble", symbol: "₽" },
  { code: "RWF", name: "Rwandan Franc", symbol: "FRw" },
  { code: "SAR", name: "Saudi Riyal", symbol: "SAR" },
  { code: "SBD", name: "Solomon Islands Dollar", symbol: "SI$" },
  { code: "SCR", name: "Seychellois Rupee", symbol: "₨" },
  { code: "SDG", name: "Sudanese Pound", symbol: "SDG" },
  { code: "SEK", name: "Swedish Krona", symbol: "kr" },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$" },
  { code: "SLL", name: "Sierra Leonean Leone", symbol: "Le" },
  { code: "SOS", name: "Somali Shilling", symbol: "Sh" },
  { code: "SRD", name: "Surinamese Dollar", symbol: "SR$" },
  { code: "SSP", name: "South Sudanese Pound", symbol: "SSP" },
  { code: "SYP", name: "Syrian Pound", symbol: "S£" },
  { code: "THB", name: "Thai Baht", symbol: "฿" },
  { code: "TJS", name: "Tajikistani Somoni", symbol: "SM" },
  { code: "TMT", name: "Turkmenistani Manat", symbol: "m" },
  { code: "TND", name: "Tunisian Dinar", symbol: "DT" },
  { code: "TOP", name: "Tongan Paʻanga", symbol: "T$" },
  { code: "TRY", name: "Turkish Lira", symbol: "₺" },
  { code: "TTD", name: "Trinidad & Tobago Dollar", symbol: "TT$" },
  { code: "TWD", name: "New Taiwan Dollar", symbol: "NT$" },
  { code: "TZS", name: "Tanzanian Shilling", symbol: "TSh" },
  { code: "UAH", name: "Ukrainian Hryvnia", symbol: "₴" },
  { code: "UGX", name: "Ugandan Shilling", symbol: "USh" },
  { code: "UYU", name: "Uruguayan Peso", symbol: "$U" },
  { code: "UZS", name: "Uzbekistani Som", symbol: "so'm" },
  { code: "VES", name: "Venezuelan Bolívar", symbol: "Bs." },
  { code: "VND", name: "Vietnamese Đồng", symbol: "₫" },
  { code: "VUV", name: "Vanuatu Vatu", symbol: "VT" },
  { code: "WST", name: "Samoan Tālā", symbol: "WS$" },
  { code: "XAF", name: "Central African CFA Franc", symbol: "FCFA" },
  { code: "XOF", name: "West African CFA Franc", symbol: "CFA" },
  { code: "XPF", name: "CFP Franc", symbol: "₣" },
  { code: "YER", name: "Yemeni Rial", symbol: "﷼" },
  { code: "ZAR", name: "South African Rand", symbol: "R" },
  { code: "ZMW", name: "Zambian Kwacha", symbol: "ZK" },
  { code: "ZWL", name: "Zimbabwean Dollar", symbol: "Z$" },
];

export function getCurrencyInfo(
  code?: string | null,
  list: CurrencyOption[] = SUPPORTED_CURRENCIES
): CurrencyOption {
  const found = list.find((c) => c.code === code);
  if (found) return found;
  return SUPPORTED_CURRENCIES[0];
}

export function getCurrencySymbol(code?: string | null): string {
  return getCurrencyInfo(code).symbol;
}

export function formatPrice(amount: number, currencyCode?: string | null): string {
  const symbol = getCurrencySymbol(currencyCode);
  return `${symbol}${Number(amount).toLocaleString()}`;
}

// Nigeria stays the default, so every existing account keeps working exactly as before.
export const DEFAULT_COUNTRY: CountryCode = "NG";

// The list used by the country picker (in the order shown on screen)
export const COUNTRY_LIST: WorldCountry[] = WORLD_COUNTRIES;

// Builds a full CountryConfig for any code. Countries in COUNTRIES keep their
// detailed theme/currency/locale. Other world countries get a minimal config
// with fallback theme — currency is never forced by country choice.
export function getCountry(code?: string | null): CountryConfig {
  if (code && COUNTRIES[code]) {
    return COUNTRIES[code];
  }

  if (code) {
    const world = WORLD_COUNTRIES.find((c) => c.code === code);
    if (world) {
      return {
        code: world.code,
        name: world.name,
        flag: world.flag,
        currency: world.currency ?? "NGN",
        currencySymbol: world.currency ? "" : "₦",
        locale: "en",
        dialCode: "",
        examples: {
          fullName: "e.g. Name",
          businessName: "e.g. Business",
          phone: "",
        },
        theme: nigeriaTheme,
      };
    }
  }

  return COUNTRIES[DEFAULT_COUNTRY];
}

// Looks up a country name by code. Falls back to the code itself if unknown.
export function getCountryName(code?: string | null): string {
  if (!code) return "";
  const found = WORLD_COUNTRIES.find((c) => c.code === code);
  return found ? found.name : code;
}

// Looks up the international dialing code for a country.
// Returns the dial code (e.g. "+55", "+44") or an empty string if unknown.
export function getDialCode(code?: string | null): string {
  if (!code) return "";
  const found = WORLD_COUNTRIES.find((c) => c.code === code);
  return found?.dialCode ?? "";
}

// Combines a country's dial code with a local phone number for storage.
// Local numbers often start with 0 (e.g. 0801...). That 0 is dropped once the
// international dial code is added, so we never store +2340801...
export function toInternationalPhone(
  localNumber: string,
  countryCode?: string | null
): string {
  const local = localNumber.trim();
  if (!local) return "";
  if (local.startsWith("+")) return local; // already international

  const dialCode = getDialCode(countryCode);
  if (!dialCode) return local;

  const digits = local.replace(/\D/g, "").replace(/^0+/, "");
  return `${dialCode}${digits}`;
}

// Removes a country's dial code from a stored phone number so the text input
// shows only the local digits. Used when editing a business profile.
export function fromInternationalPhone(
  storedPhone: string,
  countryCode?: string | null
): string {
  const phone = (storedPhone || "").trim();
  const dialCode = getDialCode(countryCode);
  if (dialCode && phone.startsWith(dialCode)) {
    return phone.slice(dialCode.length).trim();
  }
  return phone;
}

// ---- Device country detection ----

// Detects the device's country from the system locale.
// Returns the ISO code if it's in our world list, otherwise null.
export async function getDeviceCountry(): Promise<CountryCode | null> {
  try {
    const locales = Localization.getLocales();
    const region = locales[0]?.regionCode;
    if (region && WORLD_COUNTRIES.some((c) => c.code === region)) {
      return region;
    }
  } catch {
    // Detection failed — fall back to null (caller uses DEFAULT_COUNTRY)
  }
  return null;
}

// Suggests a country for a new or unset profile.
// Priority:
// 1. The country already saved in the database (if any)
// 2. The device's detected country (if in our world list)
// 3. DEFAULT_COUNTRY (Nigeria)
export async function suggestCountry(
  savedCountry?: string | null
): Promise<CountryCode> {
  if (savedCountry && WORLD_COUNTRIES.some((c) => c.code === savedCountry)) {
    return savedCountry;
  }
  const device = await getDeviceCountry();
  if (device) {
    return device;
  }
  return DEFAULT_COUNTRY;
}
