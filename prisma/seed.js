const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const WORKSPACES = [
  {
    name: "Kantor 1 — Utama",
    description: "Divisi Utama · Konten korporat & update produk",
    apiToken: "upl_live_k1_908ef665bbb2197924b6556a",
  },
  {
    name: "Kantor 2 — Keekopi",
    description: "Divisi F&B · Keekopi coffee shop",
    apiToken: "upl_live_k2_b1a099cae671f8ef82c83eff",
  },
  {
    name: "Kantor 3 — Law Firm",
    description: "Divisi Legal · Edukasi & konsultasi hukum",
    apiToken: "upl_live_k3_4f685f45d59ee9eb2832f0ad",
  },
];

async function main() {
  for (const data of WORKSPACES) {
    const workspace = await prisma.workspace.upsert({
      where: { apiToken: data.apiToken },
      update: { name: data.name, description: data.description },
      create: data,
    });
    console.log(`✓ Workspace ${workspace.name} (${workspace.id})`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
