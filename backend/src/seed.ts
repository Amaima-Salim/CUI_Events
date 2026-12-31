import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { config } from "./config";
import { Event, RefreshToken, Reservation, User } from "./models";

async function main() {
  await mongoose.connect(config.MONGO_URL);
  if (process.argv.includes("--if-empty") && (await User.estimatedDocumentCount())) return mongoose.disconnect();
  await Promise.all([User, Event, Reservation, RefreshToken].map((m) => (m as typeof User).deleteMany({})));
  await Promise.all([User, Event, Reservation].map((m) => (m as typeof User).syncIndexes()));

  const passwordHash = await bcrypt.hash("pass1234", 10);
  const people = [
    ["Admin User", "admin1", "admin"], ["Sana Ahmed", "staff1", "staff"], ["Bilal Khan", "staff2", "staff"],
    ["Ali Raza", "student1", "student"], ["Ayesha Noor", "student2", "student"], ["Hamza Tariq", "student3", "student"],
    ["Fatima Zahra", "student4", "student"], ["Usman Ali", "student5", "student"],
  ];
  const users = await User.insertMany(people.map(([name, username, role]) =>
    ({ name, username, role, email: `${username}@cui.edu.pk`, passwordHash })));

  const at = (days: number, hour: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(hour, 0, 0, 0);
    return d;
  };
  const rows: [string, string, string, string, number, number, number, string][] = [
    ["AI in Healthcare Seminar", "Seminar", "Main Auditorium", "Researchers and clinicians show how machine learning supports diagnosis, with an open Q&A.", 9, 10, 120, ""],
    ["Full-Stack Web Bootcamp", "Workshop", "Software Lab 3", "A hands-on day building and deploying an application with React, Node.js and MongoDB. Bring a laptop.", 12, 9, 40, ""],
    ["Speed Programming Contest", "Competition", "CS Block, Lab 1", "Teams solve algorithmic problems against the clock. Prizes for the top three.", 15, 11, 60, ""],
    ["Spring Career Fair", "Career", "University Lawn", "Meet recruiters from software houses, banks and startups. Carry printed copies of your CV.", 20, 10, 500, ""],
    ["Cultural Night", "Cultural", "Open Air Theatre", "Music, theatre and food stalls run by student societies from across the campus.", 25, 18, 300, ""],
    ["Inter-Department Futsal", "Sports", "Sports Complex", "Knockout futsal tournament between departments. Spectator seating is limited.", 30, 15, 80, ""],
    ["Founder Fireside Chat", "Seminar", "Incubation Center", "A small-group conversation with a startup founder. Only two seats, ideal for the sold-out demo.", 7, 16, 2, ""],
    ["Cloud and DevOps Workshop", "Workshop", "Seminar Hall B", "Containers, CI/CD and monitoring explained through a live deployment.", 18, 13, 35, ""],
  ];
  await Event.insertMany(rows.map(([title, category, venue, description, days, hour, capacity]) => ({
    title, category, venue, description, capacity, seatsLeft: capacity,
    startsAt: at(days, hour), endsAt: at(days, hour + 3), createdBy: users[1]._id,
  })));
  console.log(`Seeded ${users.length} users and ${rows.length} events. Password for all: pass1234`);
  await mongoose.disconnect();
}
main().catch((err) => { console.error(err); process.exit(1); });
