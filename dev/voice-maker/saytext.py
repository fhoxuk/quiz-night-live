"""Turns a line as it is shown into the words to say: numbers, years, signs and abbreviations written out."""
import re, unicodedata
from num2words import num2words
LET = {'en': dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'Ay Bee See Dee Ee Eff Gee Aitch Eye Jay Kay Ell Em En Oh Pee Cue Ar Ess Tee You Vee Double-you Ex Why Zed'.split())),
       'pt': dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'Á Bê Cê Dê É Éfe Gê Agá Í Jota Capa Éle Éme Éne Ó Pê Quê Érre Ésse Tê Ú Vê Dáblio Xis Ípsilon Zê'.split()))}
NOT_YEARS = {1000, 1024, 2048}
FEM = r'diferenças|coisas|horas|cartas|patas|teclas|ilhas|maçãs|pessoas|semanas|caixas|rodas|luas|pernas'
EN = [(r'\bWorld War II\b', 'World War Two'), (r'\bVIII\b', 'the Eighth'), (r'\bHTTP\b', 'H T T P'), (r'\bHTML\b', 'H T M L'), (r'\b(CPU|USB|VPN|DNA|USA|UK|US|GB|AI|TV|DS)\b', lambda m: ' '.join(m[1])),
      (r'\bH2O\b', 'H two O'), (r'\bN64\b', 'N sixty-four'), (r'\bU2\b', 'You Two'), (r'\bE\.T\.(?=[\s"]*[\w?"])', 'E T'), (r'\bE\.T\.+', 'E T.'), (r'\bWALL-E\b', 'Wally'), (r'\bNo\. ?(\d)', r'number \1'), (r'\bthe \(jokey\)', 'the jokey'), (r' \((\w+)\)', r', \1'), (r'\bJr\.', 'Junior.'), (r'\bNES\b', 'N E S'), (r'\bSNES\b', 'S N E S'), (r'^(Pt|Gd|Au|Ag|Na|Fe)\.$', lambda m: ' '.join(m[1].upper()) + '.'), (r'^Po\.$', 'Poe.'), (r'\b[Ww][Ww][Ww]\b', 'double-u double-u double-u'), (r'\b221B\b', 'two two one B'),
      (r'\b([A-Z])\.(?:([A-Z])\.)?([A-Z])\. ', lambda m: ' '.join(x for x in m.groups() if x) + ' '), (r'\bDr\.', 'Doctor'), (r'\bMrs\.', 'Missus'), (r'\bMr\.', 'Mister'), (r'\bSt\.', 'Saint'),
      (r'the # symbol', 'the hash symbol'), (r'the & symbol', 'the "and" symbol'), (r'\s*&\s*', ' and '), (r'\b1/4\b', 'one quarter'), (r'°C', ' degrees Celsius'), (r'°F', ' degrees Fahrenheit'), (r'\bm/s\b', 'metres per second'),
      (r'\bkm\b', 'kilometres'), (r'\bcm\b', 'centimetres'), (r'(\d)%', r'\1 percent'), (r'(\d) ?[x×] ?(\d)', r'\1 times \2'), (r'(\d) ?÷ ?(\d)', r'\1 divided by \2'), (r'(\d) ?\+ ?(\d)', r'\1 plus \2'), (r'(\d) [-−] (\d)', r'\1 minus \2'), (r'(?<![\w])[-−](\d)', r'minus \1'),
      (r'\b(1[89]\d)0s\b', lambda m: re.sub('y$', 'ies', num2words(int(m[1] + '0'), to='year')))]
PT = [(r'^Up\.$', 'Ap.'), (r'\bRoxa\b', 'Rocha'), (r'\broxa\b', 'rocha'), (r'\bMB Way', 'éme bê uei'), (r'\bNaCl\b', 'éne á cê éle'), (r'^Au\.$', 'á u.'), (r'^Ag\.$', 'á gê.'), (r'^Io\.$', 'Ío.'), (r'É X \(Twitter\)', 'É o xis. Twitter'), (r'\bD\. (Maria)\b', r'Dona \1'), (r'\bD\. ', 'Dom '), (r'(Dom \w+) II\b', r'\1 Segundo'), (r'(Dona \w+) II\b', r'\1 Segunda'), (r'(Dom \w+) III\b', r'\1 Terceiro'), (r'(Dom \w+) IV\b', r'\1 Quarto'), (r'(Dom \w+) VI\b', r'\1 Sexto'), (r'(Dom \w+) V\b', r'\1 Quinto'), (r'(Dom \w+) I\b', r'\1 Primeiro'), (r'(Dona \w+) I\b', r'\1 Primeira'), (r'\bGNR\b', 'gê éne érre'), (r'comes 1,', 'comes uma,'),
      (r'\bMCMLXXIV\b', 'eme, cê, eme, éle, xis, xis, i, vê'), (r'\bXL\b', 'xis, éle'), (r'\bH2O\b', 'agá dois ó'), (r'\bCO2\b', 'cê ó dois'), (r'\bO2\b', 'ó dois'), (r'\bB12\b', 'bê doze'), (r'\bADN\b', 'á dê éne'), (r'\bIA\b', 'i á'), (r'\bTV\b', 'tê vê'), (r'\bAB positivo', 'á bê positivo'),
      (r'\bMB\b', 'éme bê'), (r'\bFC Porto', 'Futebol Clube do Porto'), (r'\bE\.T\.(?=\s*\w)', 'i ti'), (r'\bE\.T\.+', 'i ti.'), (r'\bGB\b', 'gigabytes'), (r'\b221B\b', 'duzentos e vinte e um bê'), (r'\bSUV\b', 'ésse u vê'),
      (r'\b(\d)\.º', lambda m: ['', 'primeiro', 'segundo', 'terceiro', 'quarto', 'quinto', 'sexto', 'sétimo', 'oitavo', 'nono'][int(m[1])]), (r'(\d),5 segundos', r'\1 segundos e meio'), (r'\s*&\s*', ' e '),
      (r'\bkm\b', 'quilómetros'), (r'\bcm\b', 'centímetros'), (r'°C', ' graus'), (r'(\d)%', r'\1 por cento'), (r'(\d) ?[x×] ?(\d)', r'\1 vezes \2'), (r'(\d) ?÷ ?(\d)', r'\1 a dividir por \2'), (r'(\d) ?\+ ?(\d)', r'\1 mais \2'), (r'(\d) [-−] (\d)', r'\1 menos \2'), (r'(?<![\w])[-−](\d)', r'menos \1')]
KEEP = {'en': {'NASA'}, 'pt': set()}

def say(t, lang):
    t = unicodedata.normalize('NFC', t).strip()
    m = re.fullmatch(r'([A-Z])\.', t)
    if m: return LET[lang][m[1]] + '.'
    for a, b in (EN if lang == 'en' else PT): t = re.sub(a, b, t)
    # words in capitals are only shouted on screen
    t = re.sub(r'(?<![^\W\d_])([^\W\d_]{2,})(?![^\W\d_])', lambda m: m[1].lower() if m[1].isupper() and m[1] not in KEEP[lang] else m[1], t)
    if lang == 'en':
        t = re.sub(r'(\d),(?=\d{3}(?!\d))', r'\1', t)
        t = re.sub(r'\b(\d)\.5 (seconds)', lambda m: num2words(int(m[1])) + ' and a half ' + m[2], t); t = re.sub(r'\bto (\d)\.5 in\b', lambda m: 'to ' + num2words(int(m[1])) + ' and a half in', t)
        t = re.sub(r'\d+\.\d+', lambda m: num2words(float(m[0])), t)
        def n(m):
            v = int(m[0]); y = 1000 <= v <= 2099 and v not in NOT_YEARS and len(m[0]) == 4 and not re.match(r' (times|metres|kilometres|words)', m.string[m.end():])
            return num2words(v, to='year', lang='en_GB') if y else num2words(v, lang='en_GB')
        t = re.sub(r'\d+', n, t)
    else:
        t = re.sub(r'(\d)[.\u00a0\u202f ](?=\d{3}(?!\d))', r'\1', t)
        t = re.sub(r'(\d+),(\d+)', lambda m: num2words(int(m[1]), lang='pt') + ' vírgula ' + num2words(int(m[2]), lang='pt'), t)
        def n(m):
            w = num2words(int(m[0]), lang='pt')
            if re.match(rf' (?:{FEM})\b', m.string[m.end():]): w = re.sub(r'\bdois$', 'duas', re.sub(r'\bum$', 'uma', w))
            return w
        t = re.sub(r'\d+', n, t)
    t = re.sub(r'["“”]', '', t); t = re.sub(r"(?<!\w)'|'(?!\w)", '', t) if lang == 'pt' else re.sub(r"(?<!\w)'([\w ]+)'(?!\w)", r'\1', t)
    t = re.sub(r'\s+', ' ', t).replace('..', '.').strip()
    return t[:1].upper() + t[1:]

def bare(t, lang):
    """Only the letters, to compare what was asked for with what speech recognition heard."""
    m = re.fullmatch(r'\s*([A-Za-z])[.!?]?\s*', t)
    if m: t = m[1].upper() + '.'   # a letter on its own
    t = unicodedata.normalize('NFD', say(t, lang).lower()); t = ''.join(c for c in t if not unicodedata.combining(c))
    t = re.sub(r'[^a-z]', '', t)
    if lang == 'en':   # the listener writes American spelling, and letters' names in its own way
        t = {'aye': 'ay', 'hey': 'ay', 'sea': 'see', 'bea': 'bee', 'be': 'bee', 'el': 'ell', 'yew': 'you', 'you': 'you', 'queue': 'cue', 'tea': 'tee', 'pea': 'pee', 'ess': 'ess', 'are': 'ar', 'why': 'why'}.get(t, t)
        for a, b in (('our', 'or'), ('metre', 'meter'), ('grey', 'gray'), ('theatre', 'theater'), ('centre', 'center'), ('ise', 'ize'), ('doughnut', 'donut'), ('whilst', 'while'), ('favourite', 'favorite'), ('tyre', 'tire'), ('jewellery', 'jewelry')): t = t.replace(a, b)
    else: t = {'ah': 'a', 'ha': 'a', 'be': 'be', 'se': 'ce', 'che': 'xis'}.get(t, t)
    return t

if __name__ == '__main__':
    import json, sys
    for l in ('en', 'pt'):
        for x in json.load(open(f'{sys.argv[1]}/lines-{l}.json', encoding='utf8')):
            s = say(x['t'], l); a = re.sub(r'["“”]', '', x['t'])
            if s != a and not (len(s) > 4 and s.lower() == a.lower()): print(l, '|', x['t'], '=>', s)
