import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { validate } from "../lib/validate";

export const teamsRouter = Router();

const createTeamSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    attack: z.number().int().min(1).max(100),
    midfield: z.number().int().min(1).max(100),
    defense: z.number().int().min(1).max(100),
  }),
});

const updateTeamSchema = z.object({
  params: z.object({
    id: z.string().min(1),
  }),
  body: z.object({
    name: z.string().min(2).optional(),
    attack: z.number().int().min(1).max(100).optional(),
    midfield: z.number().int().min(1).max(100).optional(),
    defense: z.number().int().min(1).max(100).optional(),
  }),
});

teamsRouter.get("/", async (_req, res) => {
  const teams = await prisma.team.findMany({ orderBy: { name: "asc" } });
  res.json(teams);
});

teamsRouter.post("/", validate(createTeamSchema), async (req, res) => {
  const team = await prisma.team.create({ data: req.body });
  res.status(201).json(team);
});

teamsRouter.patch("/:id", validate(updateTeamSchema), async (req, res) => {
  const { id } = req.params;

  const existing = await prisma.team.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: "TeamNotFound" });

  const updated = await prisma.team.update({
    where: { id },
    data: req.body,
  });

  res.json(updated);
});
