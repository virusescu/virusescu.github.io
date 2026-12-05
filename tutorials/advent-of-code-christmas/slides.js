window.PRESENTATION_DATA = {
  id: "advent-of-code-christmas",
  format: "desktop",
  lang: "ro",
  sfx: true,
  title: "Advent of Code: Aventură de Crăciun",
  subtitle: "Dicționare, Ceasul Greedy și Pătrate pe Grid în Python",
  theme: {
    accent: "#22c55e",
    accentGlow: "rgba(34, 197, 94, 0.42)",
    badgeColor: "#fde047"
  },
  slides: [
    {
      id: "slide-01",
      type: "hero",
      badge: "ADVENT OF CODE • CRĂCIUN",
      title: "Aventură de Crăciun în Cod!",
      subtitle: "3 zile de Advent of Code în Python: dict, greedy, matrici",
      audio: "audio/slide-01.mp3",
      narration: "Ho, ho, ho, micule programator! Ești gata pentru trei misiuni festive din Advent of Code? Pornim din șopronul cu cutii, trecem pe la ferma cu șase culori și intrăm în pădurea cu ceață. Trei probleme reale, un singur plan în Python!",
      narrationTts: "Ho, ho, ho, micule programator! Ești gata pentru trei misiuni festive din Advent of Coud? Pornim din șopronul cu cutii, trecem pe la ferma cu șase culori și intrăm în pădurea cu ceață. Trei probleme reale, un singur plan în Paiton!",
      content: {
        highlights: [
          {
            icon: "📦",
            title: "Ziua 1: Dusty Shed",
            text: "Numărăm ID-uri de cutii cu dicționare și sortăm perechi.",
            tts: "Ziua 1: Dasti Șed. Numărăm I D-uri de cutii cu dicționare și sortăm perechi."
          },
          {
            icon: "🌈",
            title: "Ziua 2: Farmland",
            text: "Ceasul cu 6 culori, modulo 6 și algoritmul greedy.",
            tts: "Ziua 2: Farmlend. Ceasul cu șase culori, modulo șase și algoritmul gridi."
          },
          {
            icon: "🌲",
            title: "Ziua 3: Foggy Forest",
            text: "Matrici 2D și vânătoarea de pătrate printre brazi.",
            tts: "Ziua 3: Foghi Forest. Matrici doi D și vânătoarea de pătrate printre brazi."
          }
        ]
      }
    },
    {
      id: "slide-02",
      type: "cards",
      badge: "CAPITOLUL 1 • ZIUA 1",
      title: "Ziua 1: Cutiile din Șopron",
      subtitle: "Lista: [57, 57, 55, 57, 76, 78, ...]",
      audio: "audio/slide-02.mp3",
      narration: "În Dusty Shed avem o listă lungă de ID-uri de cutii. Dacă am sorta cu Bubble Sort, numerele egale s-ar lipi între ele. Dar cu un dicționar e și mai rapid: un caiet cu două coloane unde trecem o singură dată și punem liniuțe!",
      narrationTts: "În Dasti Șed avem o listă lungă de I D-uri de cutii. Dacă am sorta cu Babăl Sort, numerele egale s-ar lipi între ele. Dar cu un dicționar e și mai rapid: un caiet cu două coloane unde trecem o singură dată și punem liniuțe!",
      content: {
        cards: [
          {
            icon: "❓",
            tag: "ÎNTREBAREA",
            title: "Cum le numărăm rapid?",
            text: "Vrem frecvența fiecărui ID fără să parcurgem lista de 100 de ori.",
            tts: "Cum le numărăm rapid? Vrem frecvența fiecărui I D fără să parcurgem lista de o sută de ori."
          },
          {
            icon: "🐢",
            tag: "PUNTE",
            title: "Ce știm: Bubble Sort",
            text: "Dacă sortăm lista, numerele egale stau lipite și le numărăm pe blocuri.",
            tts: "Ce știm: Babăl Sort. Dacă sortăm lista, numerele egale stau lipite și le numărăm pe blocuri."
          },
          {
            icon: "📓",
            tag: "DICT",
            title: "Caietul cu două coloane",
            text: "Trecem o dată prin listă și notăm: ID → de câte ori l-am văzut.",
            tts: "Caietul cu două coloane. Trecem o dată prin listă și notăm: I D, de câte ori l-am văzut."
          }
        ]
      }
    },
    {
      id: "slide-03",
      type: "cards",
      badge: "ZIUA 1 • EXEMPLU",
      title: "Exemplul pe Hârtie (Ziua 1)",
      subtitle: "Verificăm calculele înainte să scriem codul",
      audio: "audio/slide-03.mp3",
      narration: "Înainte să scriem cod, verificăm pe exemplul din enunț! La Partea 1 înmulțim primele trei ID-uri dese și obținem 186276. La Partea 2 le luăm pe cele rare și obținem 193050. Partea tare? O singură funcție le rezolvă pe amândouă!",
      narrationTts: "Înainte să scriem cod, verificăm pe exemplul din enunț! La Partea 1 înmulțim primele trei I D-uri dese și obținem 186.276. La Partea 2 le luăm pe cele rare și obținem 193.050. Partea tare? O singură funcție le rezolvă pe amândouă!",
      content: {
        cards: [
          {
            icon: "🥇",
            tag: "PARTEA 1",
            title: "Top 3 cele mai frecvente",
            text: "57 (×6), 43 (×5), 76 (×4) → 57 × 43 × 76 = 186276.",
            tts: "Partea 1, top 3 cele mai frecvente: 57 de șase ori, 43 de cinci ori, 76 de patru ori. Produsul este 186.276."
          },
          {
            icon: "🥉",
            tag: "PARTEA 2",
            title: "Top 3 cele mai rare",
            text: "78 (×3), 45 (×2), 55 (×1) → 78 × 45 × 55 = 193050.",
            tts: "Partea 2, top 3 cele mai rare: 78 de trei ori, 45 de două ori, 55 o dată. Produsul este 193.050."
          },
          {
            icon: "🎁",
            tag: "COD CURAT",
            title: "Aceeași funcție!",
            text: "Nu rescriem totul pentru Partea 2. Schimbăm doar direcția sortării!"
          }
        ]
      }
    },
    {
      id: "slide-04",
      type: "code",
      badge: "ZIUA 1 • PYTHON",
      title: "Codul Zilei 1: solve_day1",
      subtitle: "Apasă → ca să urmărești cei 4 pași",
      audio: "audio/slide-04.mp3",
      narration: "Uite scheletul funcției solve_day1. Mai întâi umplem dicționarul cu frecvențe, apoi construim perechi ca să putem sorta, și la final înmulțim primele trei ID-uri. Parcurge pașii unul câte unul ca să vezi fiecare bloc!",
      narrationTts: "Uite scheletul funcției solv dei unu. Mai întâi umplem dicționarul cu frecvențe, apoi construim perechi ca să putem sorta, și la final înmulțim primele trei I D-uri. Parcurge pașii unul câte unul ca să vezi fiecare bloc!",
      content: {
        language: "python",
        filename: "day1_dusty_shed.py",
        code: [
          "def solve_day1(ids,",
          "               most_common=True):",
          "  counts = {}",
          "  for item_id in ids:",
          "    if item_id in counts:",
          "      counts[item_id] += 1",
          "    else:",
          "      counts[item_id] = 1",
          "  pairs = []",
          "  for item_id in counts:",
          "    pairs.append(",
          "      (counts[item_id], item_id))",
          "  pairs.sort(reverse=most_common)",
          "  return (pairs[0][1] *",
          "    pairs[1][1] * pairs[2][1])"
        ].join("\n"),
        steps: [
          {
            lines: "3-8",
            note: "Pasul 1: Numărăm de câte ori apare fiecare ID în dicționarul counts.",
            tts: "Pasul 1: Numărăm de câte ori apare fiecare I D în dicționarul caunț."
          },
          {
            lines: "9-12",
            note: "Pasul 2: Facem perechi (frecvență, id) ca să sortăm după frecvență.",
            tts: "Pasul 2: Facem perechi frecvență și I D ca să sortăm după frecvență."
          },
          {
            lines: "13",
            note: "Pasul 3: Sortăm perechile! Poți testa întâi Bubble Sort, apoi pairs.sort().",
            tts: "Pasul 3: Sortăm perechile! Poți testa întâi Babăl Sort, apoi peărs punct sort."
          },
          {
            lines: "14-15",
            note: "Pasul 4: Înmulțim primele 3 ID-uri din listă (pairs[0][1], pairs[1][1], pairs[2][1]).",
            tts: "Pasul 4: Înmulțim primele trei I D-uri din listă."
          }
        ]
      }
    },
    {
      id: "slide-05",
      type: "input",
      badge: "ÎNTREBARE RAPIDĂ • 1",
      title: "Twist pentru Partea 2!",
      subtitle: "Câte linii de cod schimbi pentru Partea 2? (apasă Enter)",
      audio: "audio/slide-05.mp3",
      narration: "Acum gândește ca un programator adevărat! Dacă ai scris deja solve_day1, câte linii trebuie să schimbi ca să rezolvi Partea 2?",
      narrationTts: "Acum gândește ca un programator adevărat! Dacă ai scris deja solv dei unu, câte linii trebuie să schimbi ca să rezolvi Partea 2?",
      content: {
        placeholder: "Scrie numărul de linii…",
        answers: ["1", "o linie", "una", "una singura", "1 linie"],
        displayAnswer: "1 linie (most_common=False)",
        hint: "Uită-te la parametrul most_common și la reverse=most_common!",
        explanation: "Corect: o singură linie! Apelăm solve_day1(ids, most_common=False). Asta înseamnă cod curat și reutilizabil!",
        explanationTts: "Corect: o singură linie! Apelăm solv dei unu cu moust comăn egal Fols. Asta înseamnă cod curat și reutilizabil!"
      }
    },
    {
      id: "slide-06",
      type: "quiz",
      badge: "QUIZ • ZIUA 1",
      title: "De ce punem (count, id)?",
      subtitle: "Alege răspunsul corect (sau apasă 1–4)",
      audio: "audio/slide-06.mp3",
      narration: "Întrebare rapidă din Ziua 1! De ce am construit perechi cu frecvența prima și ID-ul al doilea, în loc de invers?",
      narrationTts: "Întrebare rapidă din Ziua 1! De ce am construit perechi cu frecvența prima și I D-ul al doilea, în loc de invers?",
      content: {
        options: [
          { text: "Sortăm după primul element", correct: true },
          { text: "Altfel Python dă eroare" },
          { text: "Dict nu poate ține numere" },
          { text: "Ca să ștergem dublurile" }
        ],
        hint: "Când sortezi o listă de perechi (a, b), după care element compară Python prima dată?",
        explanation: "Corect: tuple-urile se sortează după primul element (count), așa că ID-urile cele mai frecvente sau rare ajung primele!",
        explanationTts: "Corect: tuple-urile se sortează după primul element, adică caunt, așa că I D-urile cele mai frecvente sau rare ajung primele!"
      }
    },
    {
      id: "slide-07",
      type: "cards",
      badge: "CAPITOLUL 2 • ZIUA 2",
      title: "Ziua 2: Ceasul cu 6 Culori",
      subtitle: "Drumul repetă la infinit: r - o - y - g - b - v",
      audio: "audio/slide-07.mp3",
      narration: "Trecem la Ziua 2, în Fulminating Farmland! Imaginează-ți cele șase culori desenate în cerc, ca un ceas cu șase ore: r, o, y, g, b, v. Robotul merge doar înainte, deci distanța este target minus current, modulo șase!",
      narrationTts: "Trecem la Ziua 2, în Fulmineiting Farmlend! Imaginează-ți cele șase culori desenate în cerc, ca un ceas cu șase ore: r, o, igrec, g, b, v. Robotul merge doar înainte, deci distanța este targhet minus carănt, modulo șase!",
      content: {
        cards: [
          {
            icon: "🎨",
            tag: "CEASUL",
            title: "6 culori în cerc",
            text: "r=0, o=1, y=2, g=3, b=4, v=5. Exact ca un ceas cu 6 ore!",
            tts: "Șase culori în cerc: r egal 0, o egal 1, igrec egal 2, g egal 3, b egal 4, v egal 5. Ca un ceas cu 6 ore!"
          },
          {
            icon: "🤖",
            tag: "EXEMPLU",
            title: "De la v (5) la b (4)",
            text: "Merge doar înainte: 5 → 0(r) → 1(o) → 2(y) → 3(g) → 4(b) = 5 pași!",
            tts: "De la v la b robotul merge doar înainte: 5, 0, 1, 2, 3, 4. Face cinci pași!"
          },
          {
            icon: "🔁",
            tag: "FORMULA",
            title: "Aritmetică modulară (% 6)",
            text: "dist = (target - current) % 6. Dacă dă 0, robotul face 6 pași!",
            tts: "Aritmetică modulară, modulo șase: dist egal targhet minus carănt modulo șase. Dacă dă zero, face șase pași!"
          }
        ]
      }
    },
    {
      id: "slide-08",
      type: "quiz",
      badge: "QUIZ • ZIUA 2",
      title: "Ești pe b (4). Câți pași la b?",
      subtitle: "Alege răspunsul corect (sau apasă 1–4)",
      audio: "audio/slide-08.mp3",
      narration: "Atenție la cazul special! Dacă robotul este deja pe b, la poziția 4, și trebuie să meargă la următorul b, câți pași face?",
      content: {
        options: [
          { text: "0 pași (stă pe loc)" },
          { text: "1 pas" },
          { text: "5 pași" },
          { text: "6 pași (un tur complet)", correct: true }
        ],
        hint: "Robotul NU are voie să stea pe loc — trebuie să ajungă la URMĂTORUL b!",
        explanation: "Corect: 6 pași! (4 - 4) % 6 dă 0, dar robotul trebuie să facă un tur complet până la următorul waypoint b.",
        explanationTts: "Corect: șase pași! Patru minus patru modulo șase dă zero, dar robotul trebuie să facă un tur complet până la următorul ueipoint b."
      }
    },
    {
      id: "slide-09",
      type: "code",
      badge: "ZIUA 2 • PARTEA 1",
      title: "Ziua 2 Partea 1: Simulare",
      subtitle: "Exemplul obbvb → 1 + 3 + 6 + 1 + 5 = 16",
      audio: "audio/slide-09.mp3",
      narration: "Hai să vedem simularea pas cu pas pentru Partea 1! Pornim robotul de pe r, poziția zero, și pentru fiecare literă din program căutăm indexul în COLORS și adunăm distanța calculată cu modulo șase.",
      narrationTts: "Hai să vedem simularea pas cu pas pentru Partea 1! Pornim robotul de pe r, poziția zero, și pentru fiecare literă din program căutăm indexul în colărs și adunăm distanța calculată cu modulo șase.",
      content: {
        language: "python",
        filename: "day2_part1.py",
        code: [
          "COLORS = \"roygbv\"",
          "",
          "def step_dist(curr, target):",
          "  dist = (target - curr) % 6",
          "  if dist == 0:",
          "    return 6",
          "  return dist",
          "",
          "def solve_day2_part1(program):",
          "  curr = 0  # Starts on 'r'",
          "  total = 0",
          "  for color in program:",
          "    nxt = COLORS.index(color)",
          "    total += step_dist(curr, nxt)",
          "    curr = nxt",
          "  return total"
        ].join("\n"),
        steps: [
          {
            lines: "1",
            note: "Pozițiile de la 0 la 5 sunt date chiar de indexul în șirul COLORS.",
            tts: "Pozițiile de la 0 la 5 sunt date chiar de indexul în șirul colărs."
          },
          {
            lines: "3-7",
            note: "step_dist calculează (target - curr) % 6 și transformă 0 în 6.",
            tts: "step dist calculează diferența modulo șase și transformă zero în șase."
          },
          {
            lines: "9-16",
            note: "Pornim de pe 'r' (0) și adunăm pașii. Pe 'obbvb' dă exact 16!",
            tts: "Pornim de pe r, adică zero, și adunăm pașii. Pe o, b, b, v, b dă exact șaisprezece!"
          }
        ]
      }
    },
    {
      id: "slide-10",
      type: "cards",
      badge: "ZIUA 2 • PARTEA 2",
      title: "Ziua 2 Partea 2: Greedy!",
      subtitle: "Putem amesteca literele! Vrem cel mai lung drum",
      audio: "audio/slide-10.mp3",
      narration: "În Partea 2 avem voie să reordonăm programul cum vrem ca să obținem drumul maxim! Aici intră algoritmul Greedy, adică lacom: mereu alegem pasul cel mai lung. Și ghici ce? Refolosim exact ideea de frecvențe din Ziua 1!",
      narrationTts: "În Partea 2 avem voie să reordonăm programul cum vrem ca să obținem drumul maxim! Aici intră algoritmul Gridi, adică lacom: mereu alegem pasul cel mai lung. Și ghici ce? Refolosim exact ideea de frecvențe din Ziua 1!",
      content: {
        cards: [
          {
            icon: "🦁",
            tag: "GREEDY",
            title: "Mereu cel mai lung pas",
            text: "Din poziția curentă, alegem întâi distanța 6, apoi 5, 4, 3, 2, 1.",
            tts: "Mereu cel mai lung pas. Din poziția curentă, alegem întâi distanța șase, apoi cinci, patru, trei, doi, unu."
          },
          {
            icon: "⏪",
            tag: "TIPAR",
            title: "Mergem invers pe ceas!",
            text: "Distanța 6 e (curr - 0) % 6, distanța 5 e (curr - 1) % 6, și tot așa!",
            tts: "Mergem invers pe ceas! Distanța 6 este aceeași culoare, iar distanța 5 este cu un pas în spate."
          },
          {
            icon: "🔗",
            tag: "ZIUA 1",
            title: "Aceleași frecvențe!",
            text: "Nu contează ordinea inițială, doar câte bucăți avem: counts = [0] * 6.",
            tts: "Aceleași frecvențe ca în Ziua 1! Nu contează ordinea inițială, doar câte bucăți avem din fiecare culoare."
          }
        ]
      }
    },
    {
      id: "slide-11",
      type: "reveal",
      badge: "CARTONAȘE • GREEDY",
      title: "Greedy din poziția o (1)",
      subtitle: "Gândește-te întâi, apoi atinge cartonașele",
      audio: "audio/slide-11.mp3",
      narration: "Să vedem dacă ai prins tiparul! Dacă robotul este pe o, care e prima alegere, a doua și a treia? Întoarce fiecare cartonaș!",
      content: {
        cards: [
          {
            icon: "🥇",
            front: "Distanța 6\n(din o = 1)",
            back: "o (1) → aceeași culoare!",
            tts: "Distanța 6 din o este tot o, aceeași culoare!"
          },
          {
            icon: "🥈",
            front: "Distanța 5\n(din o = 1)",
            back: "r (0) → cu 1 în spate!",
            tts: "Distanța 5 din o este r, cu un pas în spate pe cerc!"
          },
          {
            icon: "🥉",
            front: "Distanța 4\n(din o = 1)",
            back: "v (5) → cu 2 în spate!",
            tts: "Distanța 4 din o este v, cu doi pași în spate!"
          },
          {
            icon: "✨",
            front: "Exemplul\nrybryb",
            back: "rrbbyy → 32 pași!",
            tts: "r, igrec, b, r, igrec, b se aranjează r, r, b, b, igrec, igrec și dă 32 de pași!"
          }
        ]
      }
    },
    {
      id: "slide-12",
      type: "code",
      badge: "ZIUA 2 • PYTHON",
      title: "Codul Greedy: Ziua 2 P2",
      subtitle: "Când iei distanța 6, arzi toate bucățile acelei culori!",
      audio: "audio/slide-12.mp3",
      narration: "Uite cum arată algoritmul Greedy în Python! Numărăm cele șase culori într-o listă de frecvențe, apoi la fiecare pas încercăm întâi distanța șase, apoi cinci, patru și așa mai departe. Truc drăguț: distanța șase te lasă pe aceeași culoare!",
      narrationTts: "Uite cum arată algoritmul Gridi în Paiton! Numărăm cele șase culori într-o listă de frecvențe, apoi la fiecare pas încercăm întâi distanța șase, apoi cinci, patru și așa mai departe. Truc drăguț: distanța șase te lasă pe aceeași culoare!",
      content: {
        language: "python",
        filename: "day2_part2_greedy.py",
        code: [
          "def solve_day2_part2(program):",
          "  counts = [0] * 6",
          "  for c in program:",
          "    counts[COLORS.index(c)] += 1",
          "  curr = 0",
          "  total = 0",
          "  for _ in range(len(program)):",
          "    for off in range(6):",
          "      cand = (curr - off) % 6",
          "      if counts[cand] > 0:",
          "        total += 6 - off",
          "        counts[cand] -= 1",
          "        curr = cand",
          "        break",
          "  return total"
        ].join("\n"),
        steps: [
          {
            lines: "2-4",
            note: "Exact ca în Ziua 1: numărăm câte instrucțiuni avem pentru fiecare culoare.",
            tts: "Exact ca în Ziua 1: numărăm câte instrucțiuni avem pentru fiecare culoare."
          },
          {
            lines: "7-10",
            note: "Încercăm offset-urile 0..5 înapoi pe ceas (distanțe de la 6 la 1).",
            tts: "Încercăm ofset-urile de la zero la cinci înapoi pe ceas, pentru distanțe de la șase la unu."
          },
          {
            lines: "11-14",
            note: "Prima culoare disponibilă dă cel mai lung pas: scădem 1 și dăm break!",
            tts: "Prima culoare disponibilă dă cel mai lung pas: scădem unu din caunț și dăm breik!"
          }
        ]
      }
    },
    {
      id: "slide-13",
      type: "input",
      badge: "CALCULEAZĂ • ZIUA 2",
      title: "Calculează pentru rybryb!",
      subtitle: "Ordinea greedy e rrbbyy (din r). Totalul? (apasă Enter)",
      audio: "audio/slide-13.mp3",
      narration: "E rândul tău la calcule! Dacă programul rybryb devine rrbbyy și pornim de pe r, câți pași face robotul în total?",
      narrationTts: "E rândul tău la calcule! Dacă programul r, igrec, b, r, igrec, b devine r, r, b, b, igrec, igrec și pornim de pe r, câți pași face robotul în total?",
      content: {
        placeholder: "Scrie numărul total…",
        answers: ["32", "32 de pasi", "32 pasi"],
        displayAnswer: "32",
        hint: "Adună pașii: 6 (r→r) + 6 (r→r) + 4 (r→b) + 6 (b→b) + 4 (b→y) + 6 (y→y)!",
        explanation: "Corect: 32! De la r la b sunt 4 pași, apoi ardem ambele b-uri, apoi 4 până la y și ardem ambele y-uri.",
        explanationTts: "Corect: treizeci și doi! De la r la b sunt patru pași, apoi rămânem pe b, apoi patru până la igrec și rămânem pe igrec."
      }
    },
    {
      id: "slide-14",
      type: "cards",
      badge: "CAPITOLUL 3 • ZIUA 3",
      title: "Ziua 3: Foggy Forest",
      subtitle: "Trecem la matrici 2D și geometrie printre brazi",
      audio: "audio/slide-14.mp3",
      narration: "În Ziua 3 intrăm în pădurea cu ceață, Foggy Forest! Aici harta este o matrice 2D cu brazi notați cu diez. Dacă fixăm colțul stânga-sus și știm lungimea laturii, găsim imediat toate celelalte trei colțuri ale unui pătrat drept!",
      narrationTts: "În Ziua 3 intrăm în pădurea cu ceață, Foghi Forest! Aici harta este o matrice doi D cu brazi notați cu diez. Dacă fixăm colțul stânga-sus și știm lungimea laturii, găsim imediat toate celelalte trei colțuri ale unui pătrat drept!",
      content: {
        cards: [
          {
            icon: "🗺️",
            tag: "MATRICE 2D",
            title: "Harta cu brazi (#)",
            text: "Fiecare celulă e grid[r][c], unde # e brad și . e spațiu liber.",
            tts: "Harta cu brazi. Fiecare celulă este grid de r și c, unde diez e brad și punct e spațiu liber."
          },
          {
            icon: "📐",
            tag: "PARTEA 1",
            title: "Pătrate aliniate cu grid-ul",
            text: "Din colțul stânga-sus (r, c) și latura size găsim toate cele 3 colțuri!",
            tts: "Pătrate aliniate cu grid-ul. Din colțul stânga-sus r, c și latura saiz găsim toate cele trei colțuri!"
          },
          {
            icon: "✅",
            tag: "TEST RAPID",
            title: "Matricea 5×5 plină",
            text: "O hartă de 5×5 plină doar cu # conține exact 30 de pătrate drepte.",
            tts: "Test rapid: o hartă de cinci pe cinci plină doar cu diez conține exact treizeci de pătrate drepte."
          }
        ]
      }
    },
    {
      id: "slide-15",
      type: "code",
      badge: "ZIUA 3 • PARTEA 1",
      title: "Ziua 3 Partea 1: Pătrate",
      subtitle: "Testăm fiecare colț (r, c) și fiecare latură s",
      audio: "audio/slide-15.mp3",
      narration: "Uite cât de curat e codul pentru Partea 1! Parcurgem fiecare rând și coloană, ne oprim doar pe brazi și încercăm toate laturile posibile până la marginea hărții. Când toate cele patru colțuri sunt diez, adunăm un pătrat!",
      content: {
        language: "python",
        filename: "day3_part1.py",
        code: [
          "def solve_day3_part1(grid):",
          "  rows = len(grid)",
          "  cols = len(grid[0])",
          "  squares = 0",
          "  for r in range(rows):",
          "    for c in range(cols):",
          "      if grid[r][c] != \"#\":",
          "        continue",
          "      lim = min(rows-1-r, cols-1-c)",
          "      for s in range(1, lim + 1):",
          "        if (grid[r][c+s] == \"#\" and",
          "            grid[r+s][c] == \"#\" and",
          "            grid[r+s][c+s] == \"#\"):",
          "          squares += 1",
          "  return squares"
        ].join("\n"),
        steps: [
          {
            lines: "5-8",
            note: "Dacă grid[r][c] nu e '#', sărim peste el cu continue.",
            tts: "Dacă grid de r și c nu este diez, sărim peste el cu continiu."
          },
          {
            lines: "9-10",
            note: "lim este latura maximă care încape în matrice fără să ieșim din margini.",
            tts: "lim este latura maximă care încape în matrice fără să ieșim din margini."
          },
          {
            lines: "11-14",
            note: "Verificăm colțurile (r, c+s), (r+s, c) și (r+s, c+s). Dacă toate sunt '#', +1!",
            tts: "Verificăm celelalte trei colțuri. Dacă toate sunt diez, am găsit un pătrat!"
          }
        ]
      }
    },
    {
      id: "slide-16",
      type: "quiz",
      badge: "QUIZ • ZIUA 3",
      title: "Unde e colțul opus?",
      subtitle: "Ai stânga-sus (2, 1) și size = 3 (apasă 1–4)",
      audio: "audio/slide-16.mp3",
      narration: "Hai să verificăm coordonatele! Dacă un pătrat are colțul din stânga-sus la 2 virgulă 1 și latura 3, unde este colțul din dreapta-jos?",
      content: {
        options: [
          { text: "(5, 4)", correct: true },
          { text: "(4, 5)" },
          { text: "(2, 4)" },
          { text: "(5, 1)" }
        ],
        hint: "Adună latura size = 3 atât la rândul r = 2, cât și la coloana c = 1!",
        explanation: "Corect: (5, 4)! Colțul dreapta-jos este mereu (r + size, c + size), adică (2 + 3, 1 + 3).",
        explanationTts: "Corect: cinci virgulă patru! Colțul dreapta-jos este mereu r plus saiz și c plus saiz."
      }
    },
    {
      id: "slide-17",
      type: "cards",
      badge: "BONUS • GEOMETRIE",
      title: "Bonus Ziua 3: Pătrate Rotite!",
      subtitle: "Exemplul 5×5 din enunț: un pătrat rotit printre brazi",
      audio: "audio/slide-17.mp3",
      narration: "Acum vine magia geometrică pentru Partea 2! În pătratul înclinat din exemplul 5 pe 5, pasul de la A la B este plus 1 în jos și plus 3 la dreapta. Ca să rotim cu 90 de grade, schimbăm valorile și punem minus la dr!",
      narrationTts: "Acum vine magia geometrică pentru Partea 2! În pătratul înclinat din exemplul 5 pe 5, pasul de la A la B este plus 1 în jos și plus 3 la dreapta. Ca să rotim cu 90 de grade, schimbăm valorile și punem minus la d r!",
      content: {
        cards: [
          {
            icon: "🎄",
            tag: "EXEMPLU 5×5",
            title: "A(0,1), B(1,4), C(4,3), D(3,0)",
            text: "Patru brazi care formează un pătrat înclinat exact pe grid-ul de 5×5!",
            tts: "Exemplul 5 pe 5: A la 0, 1, B la 1, 4, C la 4, 3 și D la 3, 0 formează un pătrat înclinat."
          },
          {
            icon: "🧭",
            tag: "VECTOR AB",
            title: "Pasul: dr = +1, dc = +3",
            text: "De la A(0,1) la B(1,4) mergem 1 în jos și 3 la dreapta.",
            tts: "Vectorul A B: d r este plus 1 și d c este plus 3. Un pas în jos și trei la dreapta."
          },
          {
            icon: "🔄",
            tag: "ROTAȚIE 90°",
            title: "(dr, dc) → (dc, -dr)",
            text: "Pasul rotit e (+3, -1): B + (3,-1) = (4,3) = C, iar A + (3,-1) = (3,0) = D!",
            tts: "Rotație la 90 de grade: pasul devine plus 3, minus 1, și ne duce exact în colțurile C și D!"
          }
        ]
      }
    },
    {
      id: "slide-18",
      type: "compare",
      badge: "ZIUA 3 • PARTEA 2",
      title: "De ce folosim un set()?",
      subtitle: "Un pătrat are 4 colțuri — nu vrem să-l numărăm de 4 ori!",
      audio: "audio/slide-18.mp3",
      narration: "Mare capcană la Partea 2! Deoarece verificăm toate perechile de brazi, același pătrat apare din patru unghiuri diferite. Soluția? Sortăm cele patru colțuri și le punem ca tuple într-un set, care elimină automat duplicatele!",
      narrationTts: "Mare capcană la Partea 2! Deoarece verificăm toate perechile de brazi, același pătrat apare din patru unghiuri diferite. Soluția? Sortăm cele patru colțuri și le punem într-un set, care elimină automat duplicatele!",
      content: {
        left: {
          tag: "❌ FĂRĂ SET",
          title: "Numărat de 4 ori",
          points: [
            "Găsim pătratul pornind din A → B",
            "Îl găsim din nou din B → C, C → D, D → A",
            "Rezultatul final iese de 4 ori prea mare"
          ]
        },
        right: {
          tag: "✅ CU SET + SORTED",
          title: "O singură dată",
          points: [
            "Sortăm cele 4 colțuri în aceeași ordine",
            "Transformăm lista în tuple ca să fie fixă",
            "set() păstrează fiecare pătrat unic!"
          ]
        }
      }
    },
    {
      id: "slide-19",
      type: "code",
      badge: "BONUS • PYTHON",
      title: "Codul Bonus: Pătrate Rotite",
      subtitle: "Vector rotit (dc, -dr) + set() pentru unicitate",
      audio: "audio/slide-19.mp3",
      narration: "Iată și codul complet pentru Partea 2! Punem toți brazii într-un set, luăm perechi de puncte, rotim vectorul cu nouăzeci de grade și verificăm dacă există și celelalte două colțuri. Sortarea în tuple garantează că nu numărăm dublu!",
      content: {
        language: "python",
        filename: "day3_part2_bonus.py",
        code: [
          "def solve_day3_part2(grid):",
          "  t = {(r, c) for r, rw in",
          "    enumerate(grid) for c, ch in",
          "    enumerate(rw) if ch == \"#\"}",
          "  found = set()",
          "  for r1, c1 in t:",
          "    for r2, c2 in t:",
          "      if (r1, c1) != (r2, c2):",
          "        dr, dc = r2 - r1, c2 - c1",
          "        c3 = (r2 + dc, c2 - dr)",
          "        c4 = (r1 + dc, c1 - dr)",
          "        if c3 in t and c4 in t:",
          "          sq = sorted([(r1,c1),",
          "            (r2,c2), c3, c4])",
          "          found.add(tuple(sq))",
          "  return len(found)"
        ].join("\n"),
        steps: [
          {
            lines: "2-5",
            note: "Strângem coordonatele tuturor brazilor '#' într-un set rapid t.",
            tts: "Strângem coordonatele tuturor brazilor diez într-un set rapid t."
          },
          {
            lines: "8-11",
            note: "Pentru două puncte diferite, rotim vectorul (dr, dc) la 90° → (dc, -dr).",
            tts: "Pentru două puncte diferite, rotim vectorul d r, d c cu nouăzeci de grade în d c, minus d r."
          },
          {
            lines: "12-16",
            note: "Dacă c3 și c4 sunt și ele brazi, sortăm cele 4 colțuri și le salvăm în found.",
            tts: "Dacă c trei și c patru sunt și ele brazi, sortăm cele patru colțuri și le salvăm în setul faund."
          }
        ]
      }
    },
    {
      id: "slide-20",
      type: "mission",
      badge: "MISIUNE PRACTICĂ • COD",
      title: "Misiunea Ta de Crăciun!",
      subtitle: "Testează exemplele reale în Python",
      audio: "audio/slide-20.mp3",
      narration: "Acum e rândul tău la tastatură! Deschide editorul de Python și testează pe rând toate cele trei zile cu exemplele din enunț. Când obții rezultatele exacte, ești gata pentru inputurile reale din Advent of Code!",
      narrationTts: "Acum e rândul tău la tastatură! Deschide editorul de Paiton și testează pe rând toate cele trei zile cu exemplele din enunț. Când obții rezultatele exacte, ești gata pentru inputurile reale din Advent of Coud!",
      content: {
        goal: "Verifică pe rând Ziua 1 (186276 / 193050), Ziua 2 (16 / 32) și Ziua 3 (30 / 1)!",
        steps: [
          {
            number: "01",
            title: "Ziua 1 — Cutii",
            text: "Rulează solve_day1 cu most_common=True și False pe exemplul din enunț.",
            tts: "Ziua 1, cutii: rulează solv dei unu cu moust comăn Tru și Fols."
          },
          {
            number: "02",
            title: "Ziua 2 — Ceas & Greedy",
            text: "Testează 'obbvb' pentru 16 și 'rybryb' pentru 32 de pași.",
            tts: "Ziua 2, ceas și gridi: testează o, b, b, v, b pentru 16 și r, igrec, b, r, igrec, b pentru 32."
          },
          {
            number: "03",
            title: "Ziua 3 — Pădurea",
            text: "Verifică matricea 5×5 plină (30) și exemplul cu pătratul rotit (1).",
            tts: "Ziua 3, pădurea: verifică matricea 5 pe 5 plină pentru 30 și pătratul rotit pentru 1."
          }
        ],
        reward: "🎄 Ești gata să rezolvi puzzle-urile reale Advent of Code!"
      }
    },
    {
      id: "slide-21",
      type: "results",
      badge: "FINAL • REZULTATE",
      title: "Super treabă, coderule!",
      subtitle: "Scorul tău la provocările de Crăciun",
      audio: "audio/slide-21.mp3",
      narration: "Felicitări, ai terminat toate cele trei capitole de Crăciun! Acum stăpânești dicționarele de frecvențe, aritmetica modulară, algoritmul greedy și matricile 2D. Sărbători cu cod curat și mult succes la Advent of Code!",
      narrationTts: "Felicitări, ai terminat toate cele trei capitole de Crăciun! Acum stăpânești dicționarele de frecvențe, aritmetica modulară, algoritmul gridi și matricile doi D. Sărbători cu cod curat și mult succes la Advent of Coud!",
      content: {
        icon: "🎄",
        tiers: [
          { min: 1, text: "Elf Senior! Toate din prima! 🌟" },
          { min: 0.6, text: "Foarte bine! Mai ai un pas până la 100%! 🎁" },
          { min: 0, text: "Bun început! Mai parcurge o dată și rupe testele! ❄️" }
        ]
      }
    }
  ]
};
