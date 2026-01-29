import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { validate } from "../lib/validate";
import { simulateMatch } from "../services/simulateMatch";

export const simulationsRouter = Router();

const tacticsSchema = z.object({
  formation: z.enum(["433", "442", "4231", "352", "343"]),
  pressing: z.number().min(0).max(100),
  lineHeight: z.number().min(0).max(100),
  tempo: z.number().min(0).max(100),
  directness: z.number().min(0).max(100),
  width: z.number().min(0).max(100),
});

const createSimSchema = z.object({
  body: z.object({
    homeTeamId: z.string().min(1),
    awayTeamId: z.string().min(1),
    homeTactics: tacticsSchema,
    awayTactics: tacticsSchema,
    seed: z.number().int().optional(),
  }),
});

simulationsRouter.get("/", async (_req, res) => {
  const sims = await prisma.simulation.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { homeTeam: true, awayTeam: true },
  });

  // Parse JSON strings so frontend gets real objects
  const parsed = sims.map((s) => ({
    ...s,
    homeTactics: JSON.parse(s.homeTactics),
    awayTactics: JSON.parse(s.awayTactics),
    result: JSON.parse(s.result),
  }));

  res.json(parsed);
});

simulationsRouter.post("/", validate(createSimSchema), async (req, res) => {
  const { homeTeamId, awayTeamId, homeTactics, awayTactics, seed } = req.body;

  if (homeTeamId === awayTeamId) {
    return res.status(400).json({ error: "SameTeam", message: "Home and away teams must be different." });
  }

  const [homeTeam, awayTeam] = await Promise.all([
    prisma.team.findUnique({ where: { id: homeTeamId } }),
    prisma.team.findUnique({ where: { id: awayTeamId } }),
  ]);

  if (!homeTeam || !awayTeam) {
    return res.status(404).json({ error: "TeamNotFound" });
  }

  const result = simulateMatch(
    { attack: homeTeam.attack, midfield: homeTeam.midfield, defense: homeTeam.defense },
    { attack: awayTeam.attack, midfield: awayTeam.midfield, defense: awayTeam.defense },
    homeTactics,
    awayTactics,
    seed ?? Date.now()
  );

  const sim = await prisma.simulation.create({
    data: {
      homeTeamId,
      awayTeamId,
      homeTactics: JSON.stringify(homeTactics),
      awayTactics: JSON.stringify(awayTactics),
      result: JSON.stringify(result),
    },
    include: { homeTeam: true, awayTeam: true },
  });

  // Return parsed objects (frontend-friendly)
  res.status(201).json({
    ...sim,
    homeTactics,
    awayTactics,
    result,
  });
});
