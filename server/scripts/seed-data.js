/**
 * Starting content for a new GymVerse database: membership plans, the three demo accounts,
 * trainers with programs and plans, blog posts and some member activity.
 * Every record goes through the same models as the live site.
 */

const plans = [
  {
    name: 'Basic',
    tagline: 'The gym floor, whenever you like',
    monthlyPrice: 3500,
    yearlyPrice: 35000,
    features: ['Gym floor and free weights, 6 am to 11 pm', 'Locker and showers', 'One fitness check-in a month', 'Every program and plan on GymVerse'],
    order: 1,
  },
  {
    name: 'Standard',
    tagline: 'Classes and coaching for steady progress',
    monthlyPrice: 6000,
    yearlyPrice: 60000,
    features: ['Everything in Basic', 'All group classes: yoga, HIIT and boxing', 'Monthly body-composition scan', 'Message any trainer'],
    highlighted: true,
    order: 2,
  },
  {
    name: 'Premium',
    tagline: 'A coach in your corner every week',
    monthlyPrice: 12000,
    yearlyPrice: 120000,
    features: ['Everything in Standard', 'Four personal training sessions a month', 'A diet plan written for you', 'Guest pass for a friend each month'],
    order: 3,
  },
];

const people = {
  admin: { name: 'Hira Malik', email: 'admin@gymverse.demo', role: 'admin', bio: 'Runs the front desk, the schedule and this website.' },
  member: { name: 'Usman Tariq', email: 'member@gymverse.demo', goal: 'build-muscle', bio: 'Software engineer getting back into lifting after two years off.' },
};

const trainers = [
  {
    key: 'trainer',
    name: 'Ayesha Siddiqui',
    email: 'trainer@gymverse.demo',
    headline: 'Strength coach: first pull-up to first 100 kg deadlift',
    bio: 'I have coached strength for nine years, mostly people who were told lifting was not for them. My sessions are built around a few big lifts done well, steady progress you can see in your logbook, and enough rest to keep showing up. I hold a level 3 personal training qualification and coach powerlifting at regional meets.',
    specialties: ['strength', 'bodybuilding'],
    experienceYears: 9,
    certifications: ['Level 3 Personal Trainer', 'Powerlifting Coach (Regional)'],
    hourlyRate: 4000,
    city: 'Lahore',
    availability: 'Mon to Fri, 7 am to 1 pm',
  },
  {
    key: 'bilal',
    name: 'Bilal Hussain',
    email: 'bilal.hussain@gymverse.demo',
    headline: 'Boxing and HIIT that leave you smiling, not limping',
    bio: 'Former amateur boxer with eleven years of teaching pad work, footwork and conditioning. My classes are fast, but every round has an easier option, so beginners and fighters train side by side. I care about clean technique first and sweat second.',
    specialties: ['boxing', 'cardio', 'crossfit'],
    experienceYears: 11,
    certifications: ['Boxing Coach Level 2', 'First Aid and CPR'],
    hourlyRate: 3500,
    city: 'Lahore',
    availability: 'Evenings, 5 pm to 10 pm',
  },
  {
    key: 'sana',
    name: 'Sana Javed',
    email: 'sana.javed@gymverse.demo',
    headline: 'Yoga and mobility for people who sit all day',
    bio: 'I teach hatha and vinyasa yoga with a focus on hips, shoulders and backs that ache from long days at a desk. Classes are slow enough to learn the shapes and strong enough to build real control. Eight years of teaching, 500 hours of training.',
    specialties: ['yoga', 'rehabilitation'],
    experienceYears: 8,
    certifications: ['RYT 500 Yoga Alliance', 'Mobility Specialist'],
    hourlyRate: 3000,
    city: 'Islamabad',
    availability: 'Mornings and weekends',
  },
  {
    key: 'hamza',
    name: 'Hamza Qureshi',
    email: 'hamza.qureshi@gymverse.demo',
    headline: 'Fat loss without starving: training plus food you enjoy',
    bio: 'Registered nutritionist and coach. I help people lose fat with three things they can keep doing: lifting twice a week, walking every day and eating normal Pakistani food in sensible amounts. No detox teas, no banned foods, just habits that last.',
    specialties: ['weight-loss', 'nutrition'],
    experienceYears: 6,
    certifications: ['Registered Nutritionist', 'Level 3 Personal Trainer'],
    hourlyRate: 4500,
    city: 'Karachi',
    availability: 'Online check-ins any day, gym sessions Tue and Thu',
  },
  {
    key: 'zara',
    name: 'Zara Ahmed',
    email: 'zara.ahmed@gymverse.demo',
    headline: 'Calisthenics: master your own bodyweight',
    bio: 'Handstands, muscle-ups and front levers, broken down into steps anyone can start today. I have been training and teaching calisthenics for five years and love watching people hit a skill they thought was impossible.',
    specialties: ['calisthenics', 'strength'],
    experienceYears: 5,
    certifications: ['Calisthenics Instructor Level 2'],
    hourlyRate: 3000,
    city: 'Lahore',
    availability: 'Weekday evenings and Saturday mornings',
  },
];

/** Builds weekly sessions from a repeating weekly pattern. */
function weeklySessions(weeks, pattern) {
  const sessions = [];
  for (let w = 1; w <= weeks; w += 1) {
    for (const s of pattern) sessions.push({ week: w, day: s.day, title: s.title, focus: s.focus, minutes: s.minutes });
  }
  return sessions;
}

const programs = [
  {
    trainer: 'trainer',
    title: 'Eight weeks to your first pull-up',
    summary: 'Rows, hangs and slow negatives that build the back and grip strength for a strict pull-up.',
    description:
      'Most people fail their first pull-up because their back and grip are not ready yet, not because they are too heavy. This program fixes that in eight weeks.\n\nThree sessions a week combine rows, dead hangs, scapular pulls and slow negatives. Every second week ends with a test so you can see progress. By week eight most people get their first strict pull-up; the rest are one or two weeks away.',
    category: 'strength',
    level: 'beginner',
    weeks: 8,
    sessionsPerWeek: 3,
    price: 0,
    goals: ['Do one strict pull-up', 'Hang from the bar for 45 seconds', 'Row your bodyweight for 10 reps'],
    equipment: ['Pull-up bar', 'Resistance bands', 'Dumbbells'],
    sessions: weeklySessions(8, [
      { day: 1, title: 'Pull strength', focus: 'Negatives, ring rows and dead hangs', minutes: 40 },
      { day: 3, title: 'Back and grip', focus: 'One-arm rows, farmer carries, scapular pulls', minutes: 35 },
      { day: 5, title: 'Practice and test', focus: 'Band-assisted pull-ups and a weekly test', minutes: 30 },
    ]),
  },
  {
    trainer: 'trainer',
    title: 'Starting Strength: the first 12 weeks',
    summary: 'Squat, bench, deadlift and press three times a week, adding a little weight every session.',
    description:
      'A simple linear program for new lifters: four big lifts, three days a week, and a little more weight every time you train. It works because beginners recover quickly and every session is a small win.\n\nYou will learn each lift in the first week, then follow the log. Deloads are built in for when progress stalls.',
    category: 'strength',
    level: 'beginner',
    weeks: 12,
    sessionsPerWeek: 3,
    price: 2500,
    goals: ['Learn the four main barbell lifts', 'Add 30 kg or more to your squat', 'Train with a written log'],
    equipment: ['Barbell', 'Squat rack', 'Bench'],
    sessions: weeklySessions(12, [
      { day: 1, title: 'Squat, bench, row', focus: '3 sets of 5 on each lift', minutes: 60 },
      { day: 3, title: 'Squat, press, deadlift', focus: '3 sets of 5, deadlift 1 set of 5', minutes: 60 },
      { day: 5, title: 'Squat, bench, chin-ups', focus: '3 sets of 5, chin-ups to near failure', minutes: 60 },
    ]),
  },
  {
    trainer: 'bilal',
    title: 'Fight Fit: six weeks of boxing conditioning',
    summary: 'Pad rounds, footwork and bodyweight circuits that build fitness you can feel in week two.',
    description:
      'Boxing training without the sparring. Each session mixes technique rounds on the bag or pads with short conditioning circuits.\n\nYou will learn a stance, the jab, cross, hooks and simple footwork, and finish the six weeks able to do ten three-minute rounds.',
    category: 'hiit',
    level: 'intermediate',
    weeks: 6,
    sessionsPerWeek: 3,
    price: 3000,
    goals: ['Learn the basic punches and footwork', 'Last ten rounds on the bag', 'Improve your resting heart rate'],
    equipment: ['Boxing gloves', 'Hand wraps', 'Heavy bag', 'Skipping rope'],
    sessions: weeklySessions(6, [
      { day: 2, title: 'Technique rounds', focus: 'Jab, cross and slips on the pads', minutes: 45 },
      { day: 4, title: 'Bag and circuits', focus: '6 bag rounds, burpees, sprawls', minutes: 45 },
      { day: 6, title: 'Long session', focus: 'Skipping, shadow boxing and core', minutes: 60 },
    ]),
  },
  {
    trainer: 'bilal',
    title: '20-minute HIIT for busy weeks',
    summary: 'Four short, hard sessions a week with no equipment, so a busy schedule is never the excuse.',
    description: 'Twenty minutes, four times a week, anywhere. Each session uses intervals of bodyweight moves that get harder every week. Ideal when work or travel leaves little time.',
    category: 'hiit',
    level: 'beginner',
    weeks: 4,
    sessionsPerWeek: 4,
    price: 0,
    goals: ['Train four times a week for a month', 'Improve your fitness without a gym'],
    equipment: ['None'],
    sessions: weeklySessions(4, [
      { day: 1, title: 'Lower body intervals', focus: 'Squats, lunges, jump squats', minutes: 20 },
      { day: 2, title: 'Upper body intervals', focus: 'Push-ups, dips, plank shoulder taps', minutes: 20 },
      { day: 4, title: 'Full body', focus: 'Burpees, mountain climbers, high knees', minutes: 20 },
      { day: 6, title: 'Core finisher', focus: 'Hollow holds, dead bugs, bicycles', minutes: 20 },
    ]),
  },
  {
    trainer: 'sana',
    title: 'Desk Reset: 30 days of mobility',
    summary: 'Fifteen-minute daily flows that undo stiff hips, tight shoulders and a sore lower back.',
    description:
      'Built for people who sit for most of the day. Each short session targets the areas desk work makes stiff: hips, upper back, neck and wrists.\n\nNo flexibility needed to start. By the end of the month most people notice they can sit, stand and sleep more comfortably.',
    category: 'flexibility',
    level: 'beginner',
    weeks: 4,
    sessionsPerWeek: 5,
    price: 0,
    goals: ['Move without stiffness after work', 'Touch your toes', 'Build a daily habit'],
    equipment: ['Yoga mat'],
    sessions: weeklySessions(4, [
      { day: 1, title: 'Hips and hamstrings', focus: 'Lunges, pigeon, forward folds', minutes: 15 },
      { day: 2, title: 'Upper back and neck', focus: 'Thread the needle, cat-cow, chin tucks', minutes: 15 },
      { day: 3, title: 'Lower back relief', focus: 'Child pose, sphinx, knee rocks', minutes: 15 },
      { day: 4, title: 'Wrists and shoulders', focus: 'Wrist circles, wall slides, eagle arms', minutes: 15 },
      { day: 5, title: 'Full flow', focus: 'A gentle 15-minute sequence', minutes: 15 },
    ]),
  },
  {
    trainer: 'hamza',
    title: 'Lean in 12: fat loss you can keep',
    summary: 'Two lifting days, daily walks and a simple eating guide for steady, lasting fat loss.',
    description:
      'Twelve weeks built around habits rather than willpower. You lift twice a week to keep your muscle, walk every day, and follow a plate guide that works with normal family meals.\n\nWeekly check-ins track your waist, weight and energy, not just the scale.',
    category: 'weight-loss',
    level: 'beginner',
    weeks: 12,
    sessionsPerWeek: 3,
    price: 4000,
    goals: ['Lose 4 to 6 kg of fat', 'Walk 8,000 steps a day', 'Keep your strength while losing weight'],
    equipment: ['Dumbbells', 'Walking shoes'],
    sessions: weeklySessions(12, [
      { day: 1, title: 'Full-body strength A', focus: 'Goblet squat, push-up, row', minutes: 45 },
      { day: 3, title: 'Long walk and check-in', focus: '45-minute walk, weekly measurements', minutes: 50 },
      { day: 5, title: 'Full-body strength B', focus: 'Deadlift, press, lunges', minutes: 45 },
    ]),
  },
  {
    trainer: 'zara',
    title: 'Handstand foundations',
    summary: 'Wrist prep, wall drills and balance work toward a steady 30-second freestanding handstand.',
    description: 'Ten weeks of short, focused practice. You will build wrist and shoulder strength, learn to kick up safely and bail out, and train balance against the wall until you can hold it free.',
    category: 'strength',
    level: 'intermediate',
    weeks: 10,
    sessionsPerWeek: 4,
    price: 3000,
    goals: ['Hold a 60-second wall handstand', 'Kick up and bail out safely', 'Balance freestanding for 10 seconds or more'],
    equipment: ['A clear wall', 'Yoga mat'],
    sessions: weeklySessions(10, [
      { day: 1, title: 'Wrist and shoulder prep', focus: 'Wrist push-ups, pike holds', minutes: 25 },
      { day: 2, title: 'Wall work', focus: 'Chest-to-wall holds, shoulder taps', minutes: 30 },
      { day: 4, title: 'Kick-ups and bails', focus: 'Controlled kick-ups, cartwheel bail', minutes: 25 },
      { day: 6, title: 'Balance practice', focus: 'Toe pulls off the wall, freestanding tries', minutes: 30 },
    ]),
  },
  {
    trainer: 'trainer',
    title: 'Hypertrophy block: upper/lower split',
    summary: 'Four days a week of moderate weights and higher reps, built to add muscle size.',
    description: 'An eight-week block for lifters with at least six months of experience. Upper and lower days alternate, each with a heavy compound lift followed by accessory work in the 8 to 15 rep range.',
    category: 'muscle-gain',
    level: 'advanced',
    weeks: 8,
    sessionsPerWeek: 4,
    price: 5000,
    goals: ['Add muscle size', 'Train each muscle twice a week'],
    equipment: ['Full gym'],
    sessions: weeklySessions(8, [
      { day: 1, title: 'Upper A', focus: 'Bench press, rows, shoulders', minutes: 70 },
      { day: 2, title: 'Lower A', focus: 'Squat, Romanian deadlift, calves', minutes: 70 },
      { day: 4, title: 'Upper B', focus: 'Overhead press, pull-ups, arms', minutes: 70 },
      { day: 5, title: 'Lower B', focus: 'Deadlift, leg press, hamstrings', minutes: 70 },
    ]),
  },
];

const exercisePlans = [
  {
    trainer: 'trainer',
    title: 'Three-day full body for beginners',
    summary: 'Squat, push, pull and carry three times a week: everything a new lifter needs, nothing more.',
    goal: 'get-stronger',
    level: 'beginner',
    daysPerWeek: 3,
    exercises: [
      { day: 1, name: 'Goblet squat', sets: 3, reps: '8-10', restSeconds: 90 },
      { day: 1, name: 'Push-up', sets: 3, reps: '8-12', restSeconds: 60, notes: 'Hands on a bench if needed' },
      { day: 1, name: 'One-arm dumbbell row', sets: 3, reps: '10 each side', restSeconds: 60 },
      { day: 3, name: 'Romanian deadlift', sets: 3, reps: '8-10', restSeconds: 90 },
      { day: 3, name: 'Dumbbell shoulder press', sets: 3, reps: '8-10', restSeconds: 60 },
      { day: 3, name: 'Farmer carry', sets: 3, reps: '30 m', restSeconds: 60 },
      { day: 5, name: 'Split squat', sets: 3, reps: '8 each leg', restSeconds: 60 },
      { day: 5, name: 'Lat pulldown', sets: 3, reps: '10-12', restSeconds: 60 },
      { day: 5, name: 'Plank', sets: 3, reps: '30-45 s', restSeconds: 45 },
    ],
  },
  {
    trainer: 'bilal',
    title: 'Conditioning circuits for fighters',
    summary: 'Short, hard circuits that build the engine for boxing, football or any sport with sprints.',
    goal: 'improve-endurance',
    level: 'intermediate',
    daysPerWeek: 3,
    exercises: [
      { day: 1, name: 'Skipping', sets: 5, reps: '2 min', restSeconds: 30 },
      { day: 1, name: 'Burpees', sets: 5, reps: '10', restSeconds: 45 },
      { day: 3, name: 'Kettlebell swings', sets: 5, reps: '20', restSeconds: 45 },
      { day: 3, name: 'Shadow boxing', sets: 5, reps: '3 min', restSeconds: 60 },
      { day: 5, name: 'Hill sprints', sets: 8, reps: '15 s', restSeconds: 90 },
      { day: 5, name: 'Medicine ball slams', sets: 4, reps: '12', restSeconds: 45 },
    ],
  },
  {
    trainer: 'zara',
    title: 'Bodyweight basics at home',
    summary: 'No equipment, four days a week: build the strength base for push-ups, pull-ups and dips.',
    goal: 'build-muscle',
    level: 'beginner',
    daysPerWeek: 4,
    exercises: [
      { day: 1, name: 'Incline push-up', sets: 4, reps: '8-12', restSeconds: 60 },
      { day: 1, name: 'Bodyweight squat', sets: 4, reps: '15', restSeconds: 45 },
      { day: 2, name: 'Table row', sets: 4, reps: '8-10', restSeconds: 60, notes: 'Lie under a sturdy table' },
      { day: 2, name: 'Glute bridge', sets: 3, reps: '15', restSeconds: 45 },
      { day: 4, name: 'Chair dip', sets: 3, reps: '8-12', restSeconds: 60 },
      { day: 4, name: 'Reverse lunge', sets: 3, reps: '10 each leg', restSeconds: 45 },
      { day: 6, name: 'Hollow body hold', sets: 4, reps: '20-30 s', restSeconds: 45 },
      { day: 6, name: 'Pike push-up', sets: 3, reps: '6-10', restSeconds: 60 },
    ],
  },
];

const dietPlans = [
  {
    trainer: 'hamza',
    title: 'Everyday desi fat-loss day (1,800 kcal)',
    summary: 'Normal Pakistani home food in portions that add up to a steady deficit, with 120 g of protein.',
    goal: 'lose-weight',
    level: 'beginner',
    diet: 'halal',
    meals: [
      { name: 'Breakfast', time: '08:00', foods: ['2 boiled eggs', '1 whole-wheat roti', 'Cup of chai with low-fat milk, no sugar'], calories: 380, protein: 20, carbs: 35, fat: 15 },
      { name: 'Lunch', time: '13:30', foods: ['Chicken karahi, one bowl (light oil)', '1 roti', 'Cucumber raita'], calories: 600, protein: 45, carbs: 45, fat: 22 },
      { name: 'Snack', time: '17:00', foods: ['Plain yogurt', '1 apple', 'Handful of roasted chana'], calories: 280, protein: 15, carbs: 40, fat: 5 },
      { name: 'Dinner', time: '20:30', foods: ['Daal, one bowl', 'Mixed sabzi', 'Half cup rice', 'Salad'], calories: 540, protein: 40, carbs: 70, fat: 10 },
    ],
  },
  {
    trainer: 'hamza',
    title: 'Muscle gain day (2,800 kcal, 160 g protein)',
    summary: 'A surplus built from simple foods: eggs, chicken, daal, rice and milk, spread over five meals.',
    goal: 'build-muscle',
    level: 'intermediate',
    diet: 'high-protein',
    meals: [
      { name: 'Breakfast', time: '07:30', foods: ['4-egg omelette', '2 parathas (light oil)', 'Glass of milk'], calories: 780, protein: 42, carbs: 70, fat: 35 },
      { name: 'Lunch', time: '13:00', foods: ['Chicken biryani, one plate', 'Raita'], calories: 750, protein: 45, carbs: 90, fat: 20 },
      { name: 'Pre-workout', time: '16:30', foods: ['2 bananas', 'Peanut butter on toast'], calories: 400, protein: 12, carbs: 60, fat: 14 },
      { name: 'Dinner', time: '20:30', foods: ['Grilled fish or chicken tikka', 'Daal', '1 cup rice'], calories: 650, protein: 50, carbs: 70, fat: 15 },
      { name: 'Before bed', time: '22:30', foods: ['Glass of milk', 'Handful of almonds'], calories: 220, protein: 11, carbs: 12, fat: 14 },
    ],
  },
  {
    trainer: 'sana',
    title: 'Vegetarian balance day',
    summary: 'A light, plant-forward day with enough protein from daal, paneer and yogurt.',
    goal: 'stay-healthy',
    level: 'beginner',
    diet: 'vegetarian',
    meals: [
      { name: 'Breakfast', time: '08:00', foods: ['Oats with milk and banana', 'Walnuts'], calories: 420, protein: 15, carbs: 60, fat: 12 },
      { name: 'Lunch', time: '13:00', foods: ['Palak paneer', '1 roti', 'Salad'], calories: 520, protein: 24, carbs: 40, fat: 28 },
      { name: 'Snack', time: '17:00', foods: ['Fruit chaat', 'Lassi (no sugar)'], calories: 250, protein: 9, carbs: 40, fat: 5 },
      { name: 'Dinner', time: '20:00', foods: ['Chana daal', 'Mixed vegetables', 'Half cup rice'], calories: 480, protein: 20, carbs: 70, fat: 10 },
    ],
  },
];

const posts = [
  {
    author: 'trainer',
    title: 'How to warm up before heavy squats',
    excerpt: 'A ten-minute routine that gets your hips, knees and ankles ready, so your first heavy set feels like your fifth.',
    category: 'training',
    tags: ['squat', 'warm-up', 'mobility'],
    body: `Most people either skip the warm-up or spend twenty minutes on it. You need about ten.

Start with three to five minutes of easy cardio: the bike, the rower or brisk walking. The goal is to feel warm, not tired.

Next, move the joints the squat uses. Ten slow hip circles each way, ten deep bodyweight squats where you pause at the bottom, and ten ankle rocks against a wall for each leg. If your hips feel tight, spend a minute in a deep squat holding on to the rack.

Then warm up with the bar itself. Do one set of eight with the empty bar, then add weight in three or four jumps, doing fewer reps each time: five, three, two, one. Your last warm-up set should be about 85 percent of your working weight.

That is it. You will feel looser, the bar will move faster, and your first working set will feel like the fifth.`,
  },
  {
    author: 'hamza',
    title: 'You do not need to give up roti to lose weight',
    excerpt: 'Why cutting out the foods you grew up with usually fails, and the plate guide that works instead.',
    category: 'nutrition',
    tags: ['fat-loss', 'desi-food', 'habits'],
    body: `Every week someone tells me they have stopped eating roti and rice to lose weight. Two months later most of them are eating it again, and feel like they failed.

Fat loss comes from eating a little less energy than you use, over a long time. No single food causes or prevents it. What matters is the total, and whether you can keep it up.

So keep the roti. Change the plate instead. Fill half of it with vegetables or salad, a quarter with protein such as chicken, daal, eggs or fish, and a quarter with roti or rice. One roti instead of three makes a bigger difference than banning it entirely.

Cook with less oil: measure it with a spoon for one week and you will be surprised. Drink chai with less sugar. Walk after dinner.

These small changes add up to a deficit you can live with, and that is the only kind that works.`,
  },
  {
    author: 'sana',
    title: 'Five stretches for people who sit all day',
    excerpt: 'Ten minutes after work to undo the stiff hips, rounded shoulders and tight neck that desk jobs leave behind.',
    category: 'recovery',
    tags: ['mobility', 'office', 'back-pain'],
    body: `Sitting is not dangerous, but sitting still for hours makes the same muscles tight every day. These five stretches take ten minutes and target exactly those areas.

First, the low lunge. Step one foot forward, lower the back knee to the floor and push the hips gently forward. Hold for one minute each side. This opens the front of the hips that shorten when you sit.

Second, thread the needle. On hands and knees, slide one arm under your body and rest your shoulder on the floor. Hold for thirty seconds each side for the upper back.

Third, the doorway chest stretch. Put your forearm on a door frame at shoulder height and step through until you feel the chest open. Thirty seconds each side.

Fourth, chin tucks. Sitting tall, pull your chin straight back to make a double chin, hold for three seconds, and repeat ten times. This counters the forward head of screen work.

Fifth, child's pose. Kneel, sit back on your heels and reach your arms forward. Breathe slowly for one minute.

Do them most days and within two weeks you will notice the difference when you stand up from your desk.`,
  },
  {
    author: 'bilal',
    title: 'What a boxing class actually feels like',
    excerpt: 'Never thrown a punch? Here is what happens in your first class, and why you do not need to be fit to start.',
    category: 'mindset',
    tags: ['boxing', 'beginners'],
    body: `The most common thing people say before their first boxing class is that they will get fit first and then come. Please do not wait. The class is how you get fit.

A beginner class starts with skipping or jogging to warm up, then a coach shows you the stance and the jab. You practise slowly in front of a mirror, then on the pads with a partner. Nobody hits you: there is no sparring in a fitness class.

The middle of the class is rounds: three minutes of work, one minute of rest. Every exercise has an easier version, and you choose how hard to go.

We finish with core work and a stretch. You will be tired, sweaty and probably smiling.

Bring water, a towel and hand wraps if you have them. We lend gloves to beginners.`,
  },
  {
    author: 'admin',
    title: 'New at GymVerse: trainer programs you can follow online',
    excerpt: 'Our trainers now publish their programs here, so you can follow a plan week by week and tick off every session.',
    category: 'news',
    tags: ['gymverse', 'programs'],
    body: `Until now, following one of our trainers' programs meant a printed sheet and a lot of guesswork. Not any more.

Every approved trainer can now publish programs on GymVerse. Each program lists its weeks, sessions and equipment. When you enroll, your dashboard shows the next session and your progress, and you can tick sessions off as you finish them.

Trainers also share free exercise plans and diet plans, and you can save the ones you like. If you have a question, message the trainer directly from their profile.

Members on any plan can use all of this at no extra cost. Some trainers charge for their longer programs; you pay them at the gym.`,
  },
];

module.exports = { plans, people, trainers, programs, exercisePlans, dietPlans, posts };
