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

  await prisma.broker.upsert({
    where: {
      companyId_name_role: { companyId: company.id, name: 'DIRECT S/M', role: 'SALESMAN' },
    },
    update: {},
    create: { companyId: company.id, name: 'DIRECT S/M', role: 'SALESMAN', city: 'AHMDABAD' },
  });

  const cities = [
    { name: 'AHMDABAD', state: 'GUJARAT' },
    { name: 'SURAT', state: 'GUJARAT' },
    { name: 'MUMBAI', state: 'MAHARASHTRA' },
    { name: 'BHIWANDI', state: 'MAHARASHTRA' },
    { name: 'BHILWARA', state: 'RAJASTHAN' },
    { name: 'MANDSAUR', state: 'MADHYA PRADESH' },
  ];
  for (const c of cities) {
    await prisma.city.upsert({
      where: { companyId_name: { companyId: company.id, name: c.name } },
      update: {},
      create: { companyId: company.id, name: c.name, state: c.state },
    });
  }

  const units = [
    { code: 'METER', name: 'Meter', description: 'Standard fabric length unit' },
    { code: 'PIECE', name: 'Piece', description: 'Piece / Thaan count' },
    { code: 'KG', name: 'Kilogram', description: 'Weight in kg' },
    { code: 'MTR', name: 'Meters', description: 'Standard fabric length unit (short)' },
    { code: 'PCS', name: 'Pieces', description: 'Piece / Thaan count (short)' },
    { code: 'KGS', name: 'Kilograms', description: 'Weight in kg (short)' },
    { code: 'CM', name: 'Centimeters', description: 'Centimeter length unit' },
    { code: 'M', name: 'Meter (Short)', description: 'Short meter label' },
  ];
  for (const u of units) {
    await prisma.unitMaster.upsert({
      where: { companyId_code: { companyId: company.id, code: u.code } },
      update: {},
      create: { companyId: company.id, code: u.code, name: u.name, description: u.description },
    });
  }

  const categories = [
    { name: 'FINISH', description: 'Finished fabric' },
    { name: 'YARN', description: 'Yarn material' },
    { name: 'GREY', description: 'Grey fabric' },
    { name: 'SUITING', description: 'Suiting fabric' },
    { name: 'SHIRTING', description: 'Shirting fabric' },
    { name: 'SAREE', description: 'Saree items' },
    { name: 'DRESS MATERIAL', description: 'Dress material' },
    { name: 'COTTON', description: 'Cotton items' },
    { name: 'SYNTHETIC', description: 'Synthetic items' },
  ];
  for (const cat of categories) {
    await prisma.categoryMaster.upsert({
      where: { companyId_name: { companyId: company.id, name: cat.name } },
      update: {},
      create: { companyId: company.id, name: cat.name, description: cat.description },
    });
  }

  const paymentModes = [
    { name: 'CREDIT', description: 'Standard credit terms' },
    { name: 'CASH', description: 'Cash settlement' },
    { name: 'CHEQUE', description: 'Cheque payment' },
    { name: 'DD', description: 'Demand Draft' },
    { name: 'NEFT/RTGS', description: 'Bank transfer' },
    { name: 'UPI', description: 'Instant UPI transfer' },
  ];
  for (const pm of paymentModes) {
    await prisma.paymentModeMaster.upsert({
      where: { companyId_name: { companyId: company.id, name: pm.name } },
      update: {},
      create: { companyId: company.id, name: pm.name, description: pm.description },
    });
  }

  const sampleTypes = [
    { name: 'FRESH', description: 'Fresh finished lot' },
    { name: 'SAMPLE', description: 'Sample piece / swatch' },
    { name: 'LOT', description: 'Bulk lot dispatch' },
    { name: 'CUT PIECE', description: 'Cut piece / fents' },
  ];
  for (const st of sampleTypes) {
    await prisma.sampleTypeMaster.upsert({
      where: { companyId_name: { companyId: company.id, name: st.name } },
      update: {},
      create: { companyId: company.id, name: st.name, description: st.description },
    });
  }

  const sundries = [
    { name: 'C.D.', addLess: 'LESS' as const, calcBy: 'PER' as const, calcOn: 'GROSS_VALUE' as const, defaultRateOrAmt: 0, isDefault: true },
    { name: 'R.D.', addLess: 'LESS' as const, calcBy: 'AMOUNT' as const, calcOn: 'MANUAL' as const, defaultRateOrAmt: 0, isDefault: true },
    { name: 'PACKING CHARGES', addLess: 'ADD' as const, calcBy: 'AMOUNT' as const, calcOn: 'MANUAL' as const, defaultRateOrAmt: 0, isDefault: true },
    { name: 'FREIGHT', addLess: 'ADD' as const, calcBy: 'AMOUNT' as const, calcOn: 'MANUAL' as const, defaultRateOrAmt: 0, isDefault: true },
  ];
  for (const su of sundries) {
    await prisma.sundryMaster.upsert({
      where: { companyId_name: { companyId: company.id, name: su.name } },
      update: {},
      create: { companyId: company.id, ...su },
    });
  }

  const items = [
    { name: 'DEFAULT FABRIC', category: 'FINISH' as const, defaultCut: 1.2, defaultRate: 11, defaultRateOn: 'PCS', gstPercent: 5 },
    { name: 'MINISTER', category: 'FINISH' as const, defaultCut: null, defaultRate: 50, defaultRateOn: 'MTR', gstPercent: 5 },
    { name: 'RAYON 14KG', category: 'FINISH' as const, defaultCut: 1.2, defaultRate: 45, defaultRateOn: 'MTR', gstPercent: 5 },
    { name: 'COTTON 60S', category: 'FINISH' as const, defaultCut: 1.2, defaultRate: 80, defaultRateOn: 'MTR', gstPercent: 5 },
  ];
  for (const it of items) {
    await prisma.item.upsert({
      where: { companyId_name: { companyId: company.id, name: it.name } },
      update: {},
      create: { companyId: company.id, ...it },
    });
  }

  const narrations = [
    { title: 'DELIVERY 7 DAYS', body: 'DELIVERY WITHIN 7 DAYS', moduleHint: 'FINISH_OFFER' },
    { title: 'CASH DISCOUNT 2%', body: 'CASH DISCOUNT 2% ON TIMELY PAYMENT', moduleHint: 'FINISH_OFFER' },
    { title: 'GOODS NOT RETURNABLE', body: 'GOODS ONCE SOLD WILL NOT BE TAKEN BACK', moduleHint: 'FINISH_OFFER' },
    { title: 'AHMEDABAD JURISDICTION', body: 'SUBJECT TO AHMEDABAD JURISDICTION', moduleHint: 'FINISH_OFFER' },
  ];
  for (const nar of narrations) {
    await prisma.narration.upsert({
      where: { companyId_title: { companyId: company.id, title: nar.title } },
      update: {},
      create: { companyId: company.id, ...nar },
    });
  }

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
