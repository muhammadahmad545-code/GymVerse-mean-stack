/**
 * The gym's own details, shown on the contact and about pages and in the footer.
 * Change these to the real gym's details before going live. Visitors reach the gym through the
 * contact form, which lands in the admin inbox, so no phone number or email is published here.
 */
export const GYM = {
  name: 'GymVerse',
  tagline: 'Train with people who know your name.',
  city: 'Lahore, Pakistan',
  area: 'Gulberg III, Lahore',
  hours: [
    { days: 'Monday to Saturday', time: '6:00 am to 11:00 pm' },
    { days: 'Sunday', time: '8:00 am to 2:00 pm' },
  ],
  // OpenStreetMap area shown on the contact page (free, no key needed).
  map: { bbox: '74.3300,31.5000,74.3700,31.5300', marker: '31.5150,74.3500' },
};
