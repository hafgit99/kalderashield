'use strict';

const { LOCALES_CORE } = require('./locales-core.cjs');
const { LOCALES_EXT } = require('./locales-ext.cjs');
const { MACOS_STRINGS } = require('./macos-strings.cjs');
const { ATTACHMENTS_STRINGS } = require('./attachments-strings.cjs');

/**
 * Global default locale is English ('en') at root '/'.
 * Turkish is served at '/tr/', and all other 10 languages under '/<code>/'.
 */
const LOCALE_ORDER = ['en', 'tr', 'de', 'fr', 'es', 'it', 'pt', 'ru', 'ja', 'ko', 'zh', 'ar'];

const SEO_META = {
  en: {
    ogLocale: 'en_US',
    keywords: 'offline password manager, local-first password manager, post-quantum password manager, open source password manager, ML-KEM-768, ML-DSA-65, Argon2id, AES-256-GCM, passkey manager, zero telemetry, Apache-2.0, Firefox password extension, BIP-39 recovery',
  },
  tr: {
    ogLocale: 'tr_TR',
    keywords: 'çevrimdışı şifre yöneticisi, yerel şifre yöneticisi, kuantum sonrası şifre yöneticisi, açık kaynak şifre yöneticisi, ML-KEM-768, ML-DSA-65, Argon2id, AES-256-GCM, passkey yöneticisi, sıfır telemetri, Apache-2.0, Firefox şifre eklentisi',
  },
  de: {
    ogLocale: 'de_DE',
    keywords: 'Offline Passwortmanager, lokaler Passwortmanager, Post-Quanten Passwortmanager, Open Source Passwortmanager, ML-KEM-768, ML-DSA-65, Argon2id, AES-256-GCM, Passkey Manager, ohne Cloud, Apache-2.0',
  },
  fr: {
    ogLocale: 'fr_FR',
    keywords: 'gestionnaire de mots de passe hors ligne, gestionnaire local, post-quantique, open source, ML-KEM-768, ML-DSA-65, Argon2id, AES-256-GCM, Passkeys, sans cloud, Apache-2.0',
  },
  es: {
    ogLocale: 'es_ES',
    keywords: 'gestor de contraseñas sin conexión, gestor local, postcuántico, código abierto, ML-KEM-768, ML-DSA-65, Argon2id, AES-256-GCM, Passkeys, sin nube, Apache-2.0',
  },
  it: {
    ogLocale: 'it_IT',
    keywords: 'password manager offline, password manager locale, post-quantistico, open source, ML-KEM-768, ML-DSA-65, Argon2id, AES-256-GCM, Passkey, senza cloud, Apache-2.0',
  },
  pt: {
    ogLocale: 'pt_BR',
    keywords: 'gerenciador de senhas offline, gerenciador local, pós-quântico, código aberto, ML-KEM-768, ML-DSA-65, Argon2id, AES-256-GCM, Passkeys, sem nuvem, Apache-2.0',
  },
  ru: {
    ogLocale: 'ru_RU',
    keywords: 'офлайн менеджер паролей, локальный менеджер паролей, постквантовый менеджер паролей, open source, ML-KEM-768, ML-DSA-65, Argon2id, AES-256-GCM, Passkeys, без облака, Apache-2.0',
  },
  ja: {
    ogLocale: 'ja_JP',
    keywords: 'オフライン パスワードマネージャー, ローカル パスワード管理, 耐量子暗号, オープンソース, ML-KEM-768, ML-DSA-65, Argon2id, AES-256-GCM, パスキー, Apache-2.0',
  },
  ko: {
    ogLocale: 'ko_KR',
    keywords: '오프라인 비밀번호 관리자, 로컬 비밀번호 관리자, 양자 내성 암호화, 오픈소스, ML-KEM-768, ML-DSA-65, Argon2id, AES-256-GCM, 패스키, Apache-2.0',
  },
  zh: {
    ogLocale: 'zh_CN',
    keywords: '离线密码管理器, 本地优先密码管理器, 抗量子密码管理器, 开源密码管理器, ML-KEM-768, ML-DSA-65, Argon2id, AES-256-GCM, 通行密钥, Apache-2.0',
  },
  ar: {
    ogLocale: 'ar_SA',
    keywords: 'مدير كلمات مرور دون إنترنت, مدير كلمات مرور محلي, تشفير ما بعد الكم, مفتوح المصدر, ML-KEM-768, ML-DSA-65, Argon2id, AES-256-GCM, Passkeys, Apache-2.0',
  },
};

const RAW_LOCALES = {
  ...LOCALES_CORE,
  ...LOCALES_EXT,
};

const LOCALES = {};
for (const code of LOCALE_ORDER) {
  LOCALES[code] = {
    ...RAW_LOCALES[code],
    prefix: code === 'en' ? '' : `/${code}`,
    ogLocale: SEO_META[code].ogLocale,
    keywords: SEO_META[code].keywords,
  };
}

/**
 * The two strings that keep the crypto lab honest.
 *
 * They live here rather than in the two dictionary files because they were
 * added after the twelve dictionaries were written and are identical in shape:
 * one warning next to the input, one note under the entropy number. The note is
 * hidden for values the page generated (their entropy is exact) and shown for
 * anything the visitor typed.
 */
const LAB_STRINGS = {
  en: {
    warning: 'Type a sample password. Never paste a real one into a website — including this one.',
    note: 'Upper bound: this assumes every character was picked at random. A password you thought of is weaker than this number.',
  },
  tr: {
    warning: 'Buraya örnek bir şifre yazın. Gerçek şifrenizi hiçbir web sitesine yapıştırmayın — bu site dahil.',
    note: 'Üst sınır: her karakterin rastgele seçildiğini varsayar. Kendi düşündüğünüz bir şifre bu sayıdan daha zayıftır.',
  },
  de: {
    warning: 'Geben Sie hier ein Beispielpasswort ein. Fügen Sie niemals ein echtes Passwort in eine Website ein – auch nicht in diese.',
    note: 'Obergrenze: Sie geht davon aus, dass jedes Zeichen zufällig gewählt wurde. Ein selbst ausgedachtes Passwort ist schwächer als dieser Wert.',
  },
  fr: {
    warning: 'Saisissez un mot de passe d’exemple. Ne collez jamais un vrai mot de passe dans un site web, y compris celui-ci.',
    note: 'Borne supérieure : chaque caractère est supposé choisi au hasard. Un mot de passe que vous inventez est plus faible que ce chiffre.',
  },
  es: {
    warning: 'Escribe una contraseña de ejemplo. Nunca pegues una contraseña real en un sitio web, ni siquiera en este.',
    note: 'Límite superior: supone que cada carácter se eligió al azar. Una contraseña que se te ocurra es más débil que esta cifra.',
  },
  it: {
    warning: 'Digita una password di esempio. Non incollare mai una password reale in un sito web, nemmeno in questo.',
    note: 'Limite superiore: presuppone che ogni carattere sia stato scelto a caso. Una password inventata da te è più debole di questo valore.',
  },
  pt: {
    warning: 'Escreva uma palavra-passe de exemplo. Nunca cole uma palavra-passe real num site — nem neste.',
    note: 'Limite superior: assume que cada carácter foi escolhido ao acaso. Uma palavra-passe inventada por si é mais fraca do que este valor.',
  },
  ru: {
    warning: 'Введите пример пароля. Никогда не вставляйте настоящий пароль на сайт — включая этот.',
    note: 'Верхняя граница: предполагается, что каждый символ выбран случайно. Пароль, придуманный вами, слабее этого числа.',
  },
  ja: {
    warning: 'ここにはサンプルのパスワードを入力してください。実際のパスワードは、このサイトを含め、どのウェブサイトにも貼り付けないでください。',
    note: '上限値です。すべての文字がランダムに選ばれたと仮定しています。自分で考えたパスワードはこの値より弱くなります。',
  },
  ko: {
    warning: '여기에는 예시 비밀번호를 입력하세요. 실제 비밀번호는 이 사이트를 포함해 어떤 웹사이트에도 붙여넣지 마세요.',
    note: '상한값입니다. 모든 문자가 무작위로 선택되었다고 가정합니다. 직접 만든 비밀번호는 이 값보다 약합니다.',
  },
  zh: {
    warning: '请在这里输入示例密码。切勿将真实密码粘贴到任何网站，包括本站。',
    note: '上限值：它假设每个字符都是随机选取的。你自己想出的密码比这个数字更弱。',
  },
  ar: {
    warning: 'اكتب كلمة مرور تجريبية هنا. لا تلصق كلمة مرور حقيقية في أي موقع، بما في ذلك هذا الموقع.',
    note: 'حد أعلى: تفترض أن كل حرف اختير عشوائيًا. كلمة المرور التي تفكر فيها بنفسك أضعف من هذا الرقم.',
  },
};

for (const code of LOCALE_ORDER) {
  LOCALES[code].home = {
    ...LOCALES[code].home,
    labWarning: LAB_STRINGS[code].warning,
    labEntropyNote: LAB_STRINGS[code].note,
  };
  LOCALES[code].macos = MACOS_STRINGS[code];
  LOCALES[code].attachments = ATTACHMENTS_STRINGS[code];
  LOCALES[code].home.compRows = [
    ...LOCALES[code].home.compRows,
    ATTACHMENTS_STRINGS[code].compRow,
  ];
}

function localePath(code, relPath) {
  const prefix = code === 'en' ? '' : `/${code}`;
  if (!relPath || relPath === '/') {
    return prefix ? `${prefix}/` : '/';
  }
  return `${prefix}${relPath.startsWith('/') ? relPath : `/${relPath}`}`;
}

module.exports = { LOCALES, LOCALE_ORDER, localePath };
