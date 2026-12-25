const seedDatabase = require('./seeder');

seedDatabase()
  .then(() => {
    console.log('Manual database seed complete.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
