/** Where people write when the site itself has a problem. */
export const CONTACT_EMAIL = "gogidzenatia5@gmail.com";

/** The last apartment count that still pays the smaller fee. */
export const SMALL_BUILDING = 100;

/** What a building pays each month for using the site, in tetri. */
export const serviceFee = (apartments: number) => (apartments > SMALL_BUILDING ? 1500 : 1000);
