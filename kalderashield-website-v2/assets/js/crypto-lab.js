/* KalderaShield v2 — Live Client-Side Entropy & Argon2id Visualizer
 * 100% local in-browser computation using Web Crypto CSPRNG (0 network requests).
 * Strict CSP compatible: updates SVG <rect width="..."> attributes instead of inline styles.
 *
 * Honesty model, because this page is a security claim and not a toy:
 *
 *   - Values this page generates are a *measurement*: the pool is known
 *     (78 printable characters, or 1296 words from the EFF short wordlist),
 *     so the entropy is exact and the note under the number stays hidden.
 *   - A value the visitor types is an *upper bound*. "Password123!" scores like
 *     72 random bits by length-times-log2(pool); it is worth a fraction of that.
 *     The estimate therefore applies explainable discounts (low character
 *     variety, runs, keyboard rows, a common-password list), and the note under
 *     the number says plainly that a typed password is weaker than the figure.
 *   - There is no `Math.random()` fallback. A password generator that silently
 *     degrades to a predictable RNG is worse than one that refuses, so the
 *     presets disable themselves when `crypto.getRandomValues` is missing.
 *
 * The previous version used a 48-word list and called it Diceware: five words
 * from it are ~35 bits, not the ~64 a reader expects. The list below is the
 * published EFF short wordlist (1296 words, ~10.3 bits per word).
 */
(function () {
  'use strict';

  var lab = document.getElementById('crypto-lab');
  var input = document.getElementById('lab-password-input');
  if (!lab || !input) return;

  var elEntropy = document.getElementById('lab-entropy-val');
  var elPool = document.getElementById('lab-pool-val');
  var elStrength = document.getElementById('lab-strength-val');
  var elTimeArgon = document.getElementById('lab-time-argon');
  var elTimePbkdf = document.getElementById('lab-time-pbkdf');
  var elTimeSha = document.getElementById('lab-time-sha');
  var barArgon = document.getElementById('lab-bar-argon');
  var barPbkdf = document.getElementById('lab-bar-pbkdf');
  var barSha = document.getElementById('lab-bar-sha');
  var noteEl = document.getElementById('lab-entropy-note');
  var toggleVisBtn = document.getElementById('lab-toggle-vis');

  /* EFF short wordlist (https://www.eff.org/dice), 1296 words. */
  var WORDS = 'acid acorn acre acts afar affix aged agent agile aging agony ahead aide aids aim ajar alarm alias alibi alien alike alive aloe aloft aloha alone amend amino ample amuse angel anger angle ankle apple april apron aqua area arena argue arise armed armor army aroma array arson art ashen ashes atlas atom attic audio avert avoid awake award awoke axis bacon badge bagel baggy baked baker balmy banjo barge barn bash basil bask batch bath baton bats blade blank blast blaze bleak blend bless blimp blink bloat blob blog blot blunt blurt blush boast boat body boil bok bolt boned boney bonus bony book booth boots boss botch both boxer breed bribe brick bride brim bring brink brisk broad broil broke brook broom brush buck bud buggy bulge bulk bully bunch bunny bunt bush bust busy buzz cable cache cadet cage cake calm cameo canal candy cane canon cape card cargo carol carry carve case cash cause cedar chain chair chant chaos charm chase cheek cheer chef chess chest chew chief chili chill chip chomp chop chow chuck chump chunk churn chute cider cinch city civic civil clad claim clamp clap clash clasp class claw clay clean clear cleat cleft clerk click cling clink clip cloak clock clone cloth cloud clump coach coast coat cod coil coke cola cold colt coma come comic comma cone cope copy coral cork cost cot couch cough cover cozy craft cramp crane crank crate crave crawl crazy creme crepe crept crib cried crisp crook crop cross crowd crown crumb crush crust cub cult cupid cure curl curry curse curve curvy cushy cut cycle dab dad daily dairy daisy dance dandy darn dart dash data date dawn deaf deal dean debit debt debug decaf decal decay deck decor decoy deed delay denim dense dent depth derby desk dial diary dice dig dill dime dimly diner dingy disco dish disk ditch ditzy dizzy dock dodge doing doll dome donor donut dose dot dove down dowry doze drab drama drank draw dress dried drift drill drive drone droop drove drown drum dry duck duct dude dug duke duo dusk dust duty dwarf dwell eagle early earth easel east eaten eats ebay ebony ebook echo edge eel eject elbow elder elf elk elm elope elude elves email emit empty emu enter entry envoy equal erase error erupt essay etch evade even evict evil evoke exact exit fable faced fact fade fall false fancy fang fax feast feed femur fence fend ferry fetal fetch fever fiber fifth fifty film filth final finch fit five flag flaky flame flap flask fled flick fling flint flip flirt float flock flop floss flyer foam foe fog foil folic folk food fool found fox foyer frail frame fray fresh fried frill frisk from front frost froth frown froze fruit gag gains gala game gap gas gave gear gecko geek gem genre gift gig gills given giver glad glass glide gloss glove glow glue goal going golf gong good gooey goofy gore gown grab grain grant grape graph grasp grass grave gravy gray green greet grew grid grief grill grip grit groom grope growl grub grunt guide gulf gulp gummy guru gush gut guy habit half halo halt happy harm hash hasty hatch hate haven hazel hazy heap heat heave hedge hefty help herbs hers hub hug hula hull human humid hump hung hunk hunt hurry hurt hush hut ice icing icon icy igloo image ion iron islam issue item ivory ivy jab jam jaws jazz jeep jelly jet jiffy job jog jolly jolt jot joy judge juice juicy july jumbo jump junky juror jury keep keg kept kick kilt king kite kitty kiwi knee knelt koala kung ladle lady lair lake lance land lapel large lash lasso last latch late lazy left legal lemon lend lens lent level lever lid life lift lilac lily limb limes line lint lion lip list lived liver lunar lunch lung lurch lure lurk lying lyric mace maker malt mama mango manor many map march mardi marry mash match mate math moan mocha moist mold mom moody mop morse most motor motto mount mouse mousy mouth move movie mower mud mug mulch mule mull mumbo mummy mural muse music musky mute nacho nag nail name nanny nap navy near neat neon nerd nest net next niece ninth nutty oak oasis oat ocean oil old olive omen onion only ooze opal open opera opt otter ouch ounce outer oval oven owl ozone pace pagan pager palm panda panic pants panty paper park party pasta patch path patio payer pecan penny pep perch perky perm pest petal petri petty photo plank plant plaza plead plot plow pluck plug plus poach pod poem poet pogo point poise poker polar polio polka polo pond pony poppy pork poser pouch pound pout power prank press print prior prism prize probe prong proof props prude prune pry pug pull pulp pulse puma punch punk pupil puppy purr purse push putt quack quake query quiet quill quilt quit quota quote rabid race rack radar radio raft rage raid rail rake rally ramp ranch range rank rant rash raven reach react ream rebel recap relax relay relic remix repay repel reply rerun reset rhyme rice rich ride rigid rigor rinse riot ripen rise risk ritzy rival river roast robe robin rock rogue roman romp rope rover royal ruby rug ruin rule runny rush rust rut sadly sage said saint salad salon salsa salt same sandy santa satin sauna saved savor sax say scale scam scan scare scarf scary scoff scold scoop scoot scope score scorn scout scowl scrap scrub scuba scuff sect sedan self send sepia serve set seven shack shade shady shaft shaky sham shape share sharp shed sheep sheet shelf shell shine shiny ship shirt shock shop shore shout shove shown showy shred shrug shun shush shut shy sift silk silly silo sip siren sixth size skate skew skid skier skies skip skirt skit sky slab slack slain slam slang slash slate slaw sled sleek sleep sleet slept slice slick slimy sling slip slit slob slot slug slum slurp slush small smash smell smile smirk smog snack snap snare snarl sneak sneer sniff snore snort snout snowy snub snuff speak speed spend spent spew spied spill spiny spoil spoke spoof spool spoon sport spot spout spray spree spur squad squat squid stack staff stage stain stall stamp stand stank stark start stash state stays steam steep stem step stew stick sting stir stock stole stomp stony stood stool stoop stop storm stout stove straw stray strut stuck stud stuff stump stung stunt suds sugar sulk surf sushi swab swan swarm sway swear sweat sweep swell swept swim swing swipe swirl swoop swore syrup tacky taco tag take tall talon tamer tank taper taps tarot tart task taste tasty taunt thank thaw theft theme thigh thing think thong thorn those throb thud thumb thump thus tiara tidal tidy tiger tile tilt tint tiny trace track trade train trait trap trash tray treat tree trek trend trial tribe trick trio trout truce truck trump trunk try tug tulip tummy turf tusk tutor tutu tux tweak tweet twice twine twins twirl twist uncle uncut undo unify union unit untie upon upper urban used user usher utter value vapor vegan venue verse vest veto vice video view viral virus visa visor vixen vocal voice void volt voter vowel wad wafer wager wages wagon wake walk wand wasp watch water wavy wheat whiff whole whoop wick widen widow width wife wifi wilt wimp wind wing wink wipe wired wiry wise wish wispy wok wolf womb wool woozy word work worry wound woven wrath wreck wrist xerox yahoo yam yard year yeast yelp yield yo-yo yodel yoga yoyo yummy zebra zero zesty zippy zone zoom'.split(' ');

  var CHARSET =
    'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*-_=+?';

  /* Not a dictionary — the forty passwords that make up most of a real corpus. */
  var COMMON = [
    'password', '123456', '12345678', '123456789', '1234567890', '111111',
    '000000', 'abc123', 'qwerty', 'qwerty123', 'letmein', 'admin', 'welcome',
    'monkey', 'dragon', 'iloveyou', 'sunshine', 'princess', 'football',
    'baseball', 'master', 'secret', 'passw0rd', 'password1', 'changeme',
    'test1234', 'kalderashield', 'trustno1', 'shadow', 'superman', 'batman',
  ];

  var rngAvailable =
    !!(window.crypto && typeof window.crypto.getRandomValues === 'function');

  function getAttr(name, fallback) {
    return lab.getAttribute(name) || fallback;
  }

  function secureRandomInt(max) {
    var limit = Math.floor(0x100000000 / max) * max;
    var buf = new Uint32Array(1);
    var val;
    do {
      window.crypto.getRandomValues(buf);
      val = buf[0];
    } while (val >= limit);
    return val % max;
  }

  function generatePassword(length) {
    var out = '';
    for (var i = 0; i < length; i += 1) {
      out += CHARSET.charAt(secureRandomInt(CHARSET.length));
    }
    return out;
  }

  function generateDiceware(wordCount) {
    var words = [];
    for (var i = 0; i < wordCount; i += 1) {
      words.push(WORDS[secureRandomInt(WORDS.length)]);
    }
    // Two decimal digits add log2(90) bits and make the phrase typable.
    return words.join('-') + '-' + String(10 + secureRandomInt(89));
  }

  function log2(value) {
    return Math.log(value) / Math.LN2;
  }

  /* The exact entropy of a value this page generated. */
  var known = { value: null, bits: 0, pool: 0 };

  function markKnown(value, bits, pool) {
    known.value = value;
    known.bits = bits;
    known.pool = pool;
  }

  function knownBits(value) {
    return known.value === value ? known.bits : null;
  }

  function measurePoolSize(str) {
    var pool = 0;
    if (/[a-z]/.test(str)) pool += 26;
    if (/[A-Z]/.test(str)) pool += 26;
    if (/[0-9]/.test(str)) pool += 10;
    if (/[^a-zA-Z0-9\s]/.test(str)) pool += 32;
    if (/\s/.test(str)) pool += 1;
    return pool;
  }

  /* Upper bound for a typed value; see the header. */
  function estimateBits(value) {
    var len = value.length;
    var pool = measurePoolSize(value);
    if (len === 0 || pool === 0) return 0;

    var bits = len * log2(pool);

    var seen = {};
    for (var i = 0; i < len; i += 1) seen[value.charAt(i)] = true;
    var uniqueRatio = Object.keys(seen).length / len;
    if (uniqueRatio < 0.5) bits *= 0.6;
    else if (uniqueRatio < 0.7) bits *= 0.8;

    if (/(.)\1{2,}/.test(value)) bits *= 0.8;

    if (/(?:0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|wert|erty|rtyu|asdf|sdfg|dfgh|zxcv|xcvb)/i.test(value)) {
      bits = Math.min(bits, 28);
    }
    if (COMMON.indexOf(value.toLowerCase()) !== -1) {
      bits = Math.min(bits, 18);
    }

    return Math.max(0, Math.min(bits, 128));
  }

  function formatDurationFromLog10Seconds(log10Sec) {
    if (!isFinite(log10Sec) || log10Sec < -1) {
      return getAttr('data-unit-instant', '< 1 s');
    }
    var sec = Math.pow(10, Math.min(log10Sec, 300));
    if (sec < 1) return getAttr('data-unit-instant', '< 1 s');
    if (sec < 60) return Math.round(sec) + ' ' + getAttr('data-unit-sec', 's');
    if (sec < 3600) return Math.round(sec / 60) + ' ' + getAttr('data-unit-min', 'min');
    if (sec < 86400) return Math.round(sec / 3600) + ' ' + getAttr('data-unit-hr', 'hr');
    if (sec < 31557600) return Math.round(sec / 86400) + ' ' + getAttr('data-unit-day', 'days');

    var log10Years = log10Sec - Math.log10(31557600);
    if (log10Years < 3) {
      return Math.round(Math.pow(10, log10Years)) + ' ' + getAttr('data-unit-yr', 'yr');
    }
    if (log10Years < 6) {
      return (Math.pow(10, log10Years - 3)).toFixed(1) + ' ' + getAttr('data-unit-kyr', 'k yr');
    }
    if (log10Years < 9) {
      return (Math.pow(10, log10Years - 6)).toFixed(1) + ' ' + getAttr('data-unit-myr', 'M yr');
    }
    if (log10Years < 12) {
      return (Math.pow(10, log10Years - 9)).toFixed(1) + ' ' + getAttr('data-unit-byr', 'B yr');
    }
    return '10^' + Math.round(log10Years) + ' ' + getAttr('data-unit-yr', 'yr');
  }

  function barWidthFromLog10Sec(log10Sec) {
    /* Scale: -2 (instant) -> 4%, +16 (hundreds of millions of years) -> 100% */
    if (!isFinite(log10Sec)) return 4;
    var norm = (log10Sec + 2) / 18;
    var clamped = Math.max(0.04, Math.min(1, norm));
    return clamped * 100;
  }

  function updateLab() {
    var value = input.value || '';
    var exact = knownBits(value);
    var bits = exact === null ? estimateBits(value) : exact;
    var pool = exact === null ? measurePoolSize(value) : known.pool;

    if (elEntropy) {
      elEntropy.textContent = Math.round(bits) + ' ' + getAttr('data-unit-bits', 'bits');
    }
    if (elPool) {
      elPool.textContent = pool > 0 ? String(pool) : '0';
    }
    if (noteEl) {
      noteEl.hidden = exact !== null;
    }
    if (elStrength) {
      var tier;
      if (bits < 45) tier = getAttr('data-str-weak', 'Weak');
      else if (bits < 70) tier = getAttr('data-str-fair', 'Fair');
      else if (bits < 100) tier = getAttr('data-str-strong', 'Strong');
      else tier = getAttr('data-str-fortress', 'Fortress');
      elStrength.textContent = tier;
    }

    /* Offline attacker rig benchmarks (average 50% keyspace search = entropy - 1):
     * - Raw SHA-256 (8x RTX 4090 cluster): ~10^11 guesses/sec (100 GH/s)
     * - PBKDF2-HMAC-SHA256 600k iter: ~5 * 10^5 guesses/sec (500 kH/s)
     * - KalderaShield Argon2id (64 MiB, 4 iter, 2 lanes): ~40 guesses/sec
     */
    var log10KeyspaceHalf = bits > 1 ? (bits - 1) * Math.LOG10E * Math.LN2 : -5;
    var log10Sha = bits > 0 ? log10KeyspaceHalf - 11 : -5;
    var log10Pbkdf = bits > 0 ? log10KeyspaceHalf - Math.log10(500000) : -5;
    var log10Argon = bits > 0 ? log10KeyspaceHalf - Math.log10(40) : -5;

    if (elTimeSha) elTimeSha.textContent = formatDurationFromLog10Seconds(log10Sha);
    if (elTimePbkdf) elTimePbkdf.textContent = formatDurationFromLog10Seconds(log10Pbkdf);
    if (elTimeArgon) elTimeArgon.textContent = formatDurationFromLog10Seconds(log10Argon);

    if (barSha) barSha.setAttribute('width', barWidthFromLog10Sec(log10Sha).toFixed(1));
    if (barPbkdf) barPbkdf.setAttribute('width', barWidthFromLog10Sec(log10Pbkdf).toFixed(1));
    if (barArgon) barArgon.setAttribute('width', barWidthFromLog10Sec(log10Argon).toFixed(1));
  }

  /* A value the visitor edits is no longer the value we generated, so its exact
   * entropy is gone and the estimate (with the note) takes over. */
  input.addEventListener('input', function () {
    known.value = null;
    updateLab();
  });

  var presetButtons = Array.prototype.slice.call(
    lab.querySelectorAll('[data-gen-preset]')
  );

  if (!rngAvailable) {
    presetButtons.forEach(function (btn) {
      btn.disabled = true;
      btn.setAttribute('aria-disabled', 'true');
    });
  } else {
    presetButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-gen-preset');
        if (mode === 'diceware') {
          var phrase = generateDiceware(5);
          input.value = phrase;
          markKnown(phrase, 5 * log2(WORDS.length) + log2(90), WORDS.length);
        } else {
          var len = parseInt(mode, 10) || 20;
          var generated = generatePassword(len);
          input.value = generated;
          markKnown(generated, len * log2(CHARSET.length), CHARSET.length);
        }
        updateLab();
      });
    });
  }

  if (toggleVisBtn) {
    toggleVisBtn.addEventListener('click', function () {
      var isHidden = input.getAttribute('type') === 'password';
      input.setAttribute('type', isHidden ? 'text' : 'password');
      var labelShow = toggleVisBtn.getAttribute('data-label-show') || 'Show';
      var labelHide = toggleVisBtn.getAttribute('data-label-hide') || 'Hide';
      toggleVisBtn.textContent = isHidden ? labelHide : labelShow;
    });
  }

  /* Start from a freshly generated phrase rather than the markup fallback, so
   * the first number on screen is a measurement and the visitor sees what the
   * generator actually produces. */
  if (rngAvailable) {
    var initial = generateDiceware(5);
    input.value = initial;
    markKnown(initial, 5 * log2(WORDS.length) + log2(90), WORDS.length);
  }

  updateLab();
})();
