import type { Spot } from "./sun.ts";

// Roughly where somebody is, from the time zone of their browser: enough for the height of the sun. Nobody is
// asked for their place, and nothing is sent or stored.

/** Cities that give a time zone its name, in whole degrees: latitude and longitude. */
const CITIES: Record<string, string> = {
  Africa:
    "Abidjan 5 -4,Accra 6 0,Addis_Ababa 9 39,Algiers 37 3,Cairo 30 31,Casablanca 34 -8,Dakar 15 -17,Johannesburg -26 28,Khartoum 16 33,Kinshasa -4 15,Lagos 6 3,Luanda -9 13,Maputo -26 33,Nairobi -1 37,Tripoli 33 13,Tunis 37 10,Windhoek -23 17",
  America:
    "Anchorage 61 -150,Argentina -35 -58,Asuncion -25 -58,Bogota 5 -74,Caracas 10 -67,Chicago 42 -88,Costa_Rica 10 -84,Denver 40 -105,Edmonton 54 -113,Guatemala 15 -91,Guayaquil -2 -80,Halifax 45 -64,Havana 23 -82,Jamaica 18 -77,La_Paz -16 -68,Lima -12 -77,Los_Angeles 34 -118,Manaus -3 -60,Mexico_City 19 -99,Montevideo -35 -56,New_York 41 -74,Panama 9 -80,Phoenix 33 -112,Puerto_Rico 18 -66,Regina 50 -105,Santiago -33 -71,Santo_Domingo 18 -70,Sao_Paulo -24 -47,St_Johns 48 -53,Tijuana 33 -117,Toronto 44 -79,Vancouver 49 -123,Winnipeg 50 -97",
  Asia: "Almaty 43 77,Amman 32 36,Baghdad 33 44,Baku 40 50,Bangkok 14 101,Beirut 34 36,Calcutta 23 88,Colombo 7 80,Damascus 33 36,Dhaka 24 90,Dubai 25 55,Ho_Chi_Minh 11 107,Hong_Kong 22 114,Jakarta -6 107,Jerusalem 32 35,Kabul 35 69,Karachi 25 67,Kathmandu 28 85,Katmandu 28 85,Kolkata 23 88,Kuala_Lumpur 3 102,Kuwait 29 48,Manila 15 121,Novosibirsk 55 83,Qatar 25 51,Riyadh 25 47,Saigon 11 107,Seoul 38 127,Shanghai 31 121,Singapore 1 104,Taipei 25 122,Tashkent 41 69,Tbilisi 42 45,Tehran 36 51,Tokyo 36 140,Vladivostok 43 132,Yangon 17 96,Yekaterinburg 57 61,Yerevan 40 44",
  Atlantic: "Azores 38 -26,Canary 28 -15,Cape_Verde 15 -24,Reykjavik 64 -22",
  Australia:
    "Adelaide -35 139,Brisbane -27 153,Darwin -12 131,Hobart -43 147,Melbourne -38 145,Perth -32 116,Sydney -34 151",
  Europe:
    "Amsterdam 52 5,Athens 38 24,Belgrade 45 20,Berlin 53 13,Brussels 51 4,Bucharest 44 26,Budapest 48 19,Chisinau 47 29,Copenhagen 56 13,Dublin 53 -6,Helsinki 60 25,Istanbul 41 29,Kiev 50 31,Kyiv 50 31,Lisbon 39 -9,London 52 0,Luxembourg 50 6,Madrid 40 -4,Malta 36 15,Minsk 54 28,Moscow 56 38,Oslo 60 11,Paris 49 2,Prague 50 14,Riga 57 24,Rome 42 12,Sofia 43 23,Stockholm 59 18,Tallinn 59 25,Vienna 48 16,Vilnius 55 25,Warsaw 52 21,Zurich 47 9",
  Pacific: "Auckland -37 175,Fiji -18 178,Guam 13 145,Honolulu 21 -158,Tongatapu -21 -175",
};
/** A latitude for the rest of a region. */
const REGIONS: Record<string, number> = {
  Africa: 8,
  America: 35,
  Asia: 30,
  Atlantic: 35,
  Australia: -33,
  Europe: 49,
  Indian: -10,
  Pacific: -15,
};
const ELSEWHERE = 37;

/** Where a time zone is. `offset` is its difference to Greenwich in winter, in minutes, east positive. */
export function spotOf(zone: string, offset: number): Spot {
  const [region = "", ...rest] = zone.split("/");
  const city = CITIES[region]?.split(",").find((one) => rest.includes(one.split(" ")[0]!));
  if (city) {
    const [, latitude, longitude] = city.split(" ");
    return { latitude: Number(latitude), longitude: Number(longitude) };
  }
  return { latitude: REGIONS[region] ?? ELSEWHERE, longitude: offset / 4 };
}

/** The place of the visitor, as their browser tells it. */
export function ownSpot(): Spot {
  const year = new Date().getFullYear();
  // Without daylight saving, which moves the clock but not the sun.
  const offset = -Math.max(
    new Date(year, 0, 1).getTimezoneOffset(),
    new Date(year, 6, 1).getTimezoneOffset(),
  );
  return spotOf(Intl.DateTimeFormat().resolvedOptions().timeZone ?? "", offset);
}
