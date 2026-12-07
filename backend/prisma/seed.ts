import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const company = await prisma.company.upsert({
    where: { code: 'BTA' },
    update: {},
    create: {
      code: 'BTA',
      name: 'BHAVESH TEXTILE AGENCY',
      licenseVersion: 'License Version',
      appVersion: '15.5.1',
    },
  });

  await prisma.financialYear.upsert({
    where: {
      companyId_label: {
        companyId: company.id,
        label: '01/04/2026 - 31/03/2027',
      },
    },
    update: { isActive: true },
    create: {
      companyId: company.id,
      label: '01/04/2026 - 31/03/2027',
      databaseName: '0001/0003/Agency_3_15420261639',
      startDate: new Date('2026-04-01T00:00:00.000Z'),
      endDate: new Date('2027-03-31T23:59:59.999Z'),
      isActive: true,
    },
  });

  await prisma.transport.upsert({
    where: { companyId_name: { companyId: company.id, name: 'DEFAULT TRANSPORT' } },
    update: {},
    create: { companyId: company.id, name: 'DEFAULT TRANSPORT', city: 'AHMDABAD' },
  });

  await prisma.transport.upsert({
    where: { companyId_name: { companyId: company.id, name: 'VRL LOGISTICS' } },
    update: {},
    create: { companyId: company.id, name: 'VRL LOGISTICS', city: 'SURAT' },
  });

  await prisma.transport.upsert({
    where: { companyId_name: { companyId: company.id, name: 'SHREE MARUTI TRANSPORT' } },
    update: {},
    create: { companyId: company.id, name: 'SHREE MARUTI TRANSPORT', city: 'MUMBAI' },
  });

  await prisma.broker.upsert({
    where: {
      companyId_name_role: { companyId: company.id, name: 'DEFAULT AGENT', role: 'AGENT' },
    },
    update: {},
    create: { companyId: company.id, name: 'DEFAULT AGENT', role: 'AGENT', city: 'AHMDABAD' },
  });

  await prisma.broker.upsert({
    where: {
      companyId_name_role: { companyId: company.id, name: 'DEFAULT AGENT', role: 'SUB_AGENT' },
    },
    update: {},
    create: { companyId: company.id, name: 'DEFAULT AGENT', role: 'SUB_AGENT', city: 'AHMDABAD' },
  });

  await prisma.broker.upsert({
    where: {
      companyId_name_role: { companyId: company.id, name: 'DEFAULT SUPP AGENT', role: 'SUPP_AGENT' },
    },
    update: {},
    create: { companyId: company.id, name: 'DEFAULT SUPP AGENT', role: 'SUPP_AGENT' },
  });

  await prisma.party.upsert({
    where: { companyId_name: { companyId: company.id, name: 'KK' } },
    update: {},
    create: { companyId: company.id, name: 'KK', city: 'AHMDABAD' },
  });

  await prisma.party.upsert({
    where: { companyId_name: { companyId: company.id, name: 'SUNDRAM FABRICS' } },
    update: {},
    create: { companyId: company.id, name: 'SUNDRAM FABRICS', city: 'SURAT' },
  });

  await prisma.party.upsert({
    where: { companyId_name: { companyId: company.id, name: 'V.P TEXTILES MANDSAUR' } },
    update: {},
    create: { companyId: company.id, name: 'V.P TEXTILES MANDSAUR', city: 'MANDSAUR' },
  });

  await prisma.supplier.upsert({
    where: { companyId_name: { companyId: company.id, name: 'CHOTHMATA SYNTHETICS' } },
    update: {},
    create: { companyId: company.id, name: 'CHOTHMATA SYNTHETICS', city: 'BHILWARA' },
  });

  await prisma.supplier.upsert({
    where: { companyId_name: { companyId: company.id, name: 'BALAJI FABRICS' } },
    update: {},
    create: { companyId: company.id, name: 'BALAJI FABRICS', city: 'BHIWANDI' },
  });

  await prisma.supplier.upsert({
    where: { companyId_name: { companyId: company.id, name: 'AMRIT SPINNERS PVT LTD' } },
    update: {},
    create: { companyId: company.id, name: 'AMRIT SPINNERS PVT LTD', city: 'MUMBAI' },
  });

  console.log('Seeded Bhavesh Textile Agency baseline masters.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
