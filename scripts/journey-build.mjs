// Step 3 of building the Journey to the West data: combine the original text
// (journey-raw.json) with its breakdowns (journey-annotated.json) into one small file
// per chapter in src/data/journey/, loaded by the app only when that chapter is opened.
// Usage: node scripts/journey-build.mjs
import fs from "node:fs";

const raw = JSON.parse(fs.readFileSync(new URL("./journey-raw.json", import.meta.url), "utf8"));
const ann = JSON.parse(fs.readFileSync(new URL("./journey-annotated.json", import.meta.url), "utf8"));
const outDir = new URL("../src/data/journey/", import.meta.url);
fs.mkdirSync(outDir, { recursive: true });

// English chapter titles (our own translation) and the real-history card that ends each chapter.
const EXTRA = {
  1: {
    title_en: "The divine root conceives and the spring flows out; the mind is trained and the Great Way is born",
    history: {
      title: "The real monk behind the story",
      zh: "玄奘", sounds: "shwen-dzahng",
      body: [
        "Journey to the West grew out of a real journey. In 629 AD the Buddhist monk Xuanzang (玄奘) left the Tang capital Chang'an (长安, today's Xi'an), slipping past a ban on travel abroad, to find Buddhist scriptures in India.",
        "He crossed deserts and the mountains of Central Asia, studied for years at the great monastery-university of Nalanda (那烂陀) in India, and came home in 645 with hundreds of texts. The emperor welcomed him, and he spent the rest of his life translating them.",
        "His travel record, the Great Tang Records on the Western Regions (大唐西域记, 646), and centuries of storytellers turned his trip into legend. By the Song dynasty a monkey helper had appeared in the tales. The novel you are reading was published in 1592 and is traditionally credited to Wu Cheng'en (吴承恩).",
        "There is no real stone monkey, of course — but there is a real 花果山 (Flower-Fruit Mountain): a mountain in Lianyungang, Jiangsu, near Wu Cheng'en's hometown of Huai'an, which claims to be the one in the book.",
      ],
    },
  },
  2: {
    title_en: "He fully grasps Bodhi's wonderful truth; cutting off the demon, he returns to the root and joins his true spirit",
    history: {
      title: "Three teachings in one book",
      zh: "三教合一", sounds: "sahn-jyow-huh-ee",
      body: [
        "In this chapter the Patriarch's lecture is described as \"三家配合\" — the three schools working together. That reflects something real about Ming-dynasty China (1368–1644): many people mixed Buddhism, Daoism and Confucianism freely, an idea called 三教合一, \"the three teachings are one\".",
        "The Patriarch has a Buddhist name (菩提, Bodhi, \"awakening\"), but the skills Wukong learns — the secret of long life, the 72 transformations, cloud-somersaulting — come from Daoist ideas about refining the body to become an immortal (仙).",
        "Readers of the time would have recognised both worlds at once. The novel is full of jokes and serious ideas drawn from all three teachings.",
      ],
    },
  },
  3: {
    title_en: "The four seas and thousand mountains all bow to him; from the nine dark realms the ten kinds are all struck from the book",
    history: {
      title: "Heaven and hell as a government",
      zh: "生死簿", sounds: "shung-sz-boo",
      body: [
        "When Wukong storms the underworld and crosses his name out of the Book of Life and Death (生死簿), he is attacking a bureaucracy. In Chinese folk religion the dead are judged by the Ten Kings of the underworld (十殿阎王), a belief that spread from the late Tang dynasty onward, complete with clerks, registers and paperwork.",
        "Heaven in the novel works the same way: the Jade Emperor (玉皇大帝) rules a court of ministers, generals and officials, much like the emperor's government on earth. The Jade Emperor was officially honoured by Song-dynasty emperors in the early 1000s and became the head of the popular pantheon.",
        "So when a monkey bullies the Dragon King for a weapon and deletes his own death record, Ming readers were laughing at something familiar: powerful officials who could be pushed around, and records that could be quietly changed.",
      ],
    },
  },
};

const seg = (a) => a.map(([zh, s, g, t]) => [zh, s || "", g || "", t || ""]);
let missing = 0;
for (const ch of raw) {
  const pages = ch.pages.map((p, i) => {
    const a = ann[`${ch.n}-${i}`];
    if (!a) { missing++; return null; }
    return {
      t: p.type === "verse" ? "v" : "p",
      s: seg(a.seg),
      m: a.modern || "",
      ms: seg(a.mseg || []),
      lit: a.literal || "",
      nat: a.natural || "",
      notes: (a.notes || []).map((n) => [n.term || "", n.sounds || "", n.explain || ""]),
    };
  }).filter(Boolean);
  const data = { n: ch.n, title: ch.title, ...EXTRA[ch.n], pages };
  fs.writeFileSync(new URL(`ch${ch.n}.json`, outDir), JSON.stringify(data));
  console.log(`chapter ${ch.n}: ${pages.length}/${ch.pages.length} pages`);
}
fs.writeFileSync(new URL("index.json", outDir), JSON.stringify(raw.map((c) => ({ n: c.n, title: c.title, title_en: EXTRA[c.n]?.title_en || "", pages: c.pages.length }))));
if (missing) console.log(`WARNING: ${missing} pages have no breakdown yet (run journey-annotate.mjs again).`);
