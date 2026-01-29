import { prisma } from "../src/lib/prisma";

async function main() {
  const teams = [
    // Scotland
    { name: "Celtic", attack: 78, midfield: 74, defense: 72 },
    { name: "Rangers", attack: 76, midfield: 73, defense: 73 },
    { name: "Aberdeen", attack: 66, midfield: 64, defense: 64 },
    { name: "Hearts", attack: 65, midfield: 63, defense: 63 },
    { name: "Hibernian", attack: 64, midfield: 62, defense: 62 },

    // Premier League-ish
    { name: "Manchester City", attack: 90, midfield: 90, defense: 88 },
    { name: "Liverpool", attack: 86, midfield: 84, defense: 83 },
    { name: "Arsenal", attack: 84, midfield: 85, defense: 84 },
    { name: "Chelsea", attack: 80, midfield: 80, defense: 80 },
    { name: "Manchester United", attack: 79, midfield: 78, defense: 78 },
    { name: "Tottenham", attack: 82, midfield: 78, defense: 76 },
    { name: "Newcastle", attack: 79, midfield: 77, defense: 77 },
    { name: "Aston Villa", attack: 78, midfield: 77, defense: 76 },
    { name: "Brighton", attack: 75, midfield: 76, defense: 74 },
    { name: "West Ham", attack: 73, midfield: 72, defense: 72 },

    // Europe big hitters
    { name: "Real Madrid", attack: 90, midfield: 89, defense: 86 },
    { name: "Barcelona", attack: 86, midfield: 86, defense: 82 },
    { name: "Bayern Munich", attack: 88, midfield: 86, defense: 84 },
    { name: "PSG", attack: 88, midfield: 84, defense: 82 },
    { name: "Inter", attack: 84, midfield: 83, defense: 85 },
    { name: "AC Milan", attack: 80, midfield: 79, defense: 80 },
    { name: "Juventus", attack: 79, midfield: 80, defense: 82 },
    { name: "Atletico Madrid", attack: 82, midfield: 82, defense: 86 },
    { name: "Dortmund", attack: 82, midfield: 79, defense: 78 },
    { name: "Napoli", attack: 82, midfield: 81, defense: 79 },
  ];

  for (const t of teams) {
    await prisma.team.upsert({
      where: { name: t.name },
      update: t,
      create: t,
    });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
