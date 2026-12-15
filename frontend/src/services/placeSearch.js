import { createGeocoder } from "../utils/geocode.utils";

/** One for the whole app: its memory and its one-request-a-second queue are shared. */
export const { searchPlaces, suggestPlaces } = createGeocoder();
