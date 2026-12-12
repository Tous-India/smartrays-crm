/**
 * English → Hindi, one file per area of the app (merged here). Simple,
 * everyday Hindi; common English words people already use stay English
 * (Check In, OTP, Location, UPI). Placeholders in braces stay as they are.
 */
import common from "./common";
import auth from "./auth";
import attendance from "./attendance";
import tracking from "./tracking";
import home from "./home";
import me from "./me";
import leave from "./leave";
import services from "./services";
import complaints from "./complaints";
import visits from "./visits";
import expenses from "./expenses";
import team from "./team";
import live from "./live";
import notifications from "./notifications";
import setup from "./setup";
import work from "./work";
import update from "./update";
import sales from "./sales";
import customers from "./customers";
import money from "./money";
import office from "./office";
import survey from "./survey";
import leads from "./leads";
import hr from "./hr";
import redesign from "./redesign";

export default {
  ...common,
  ...auth,
  ...attendance,
  ...tracking,
  ...home,
  ...me,
  ...leave,
  ...services,
  ...complaints,
  ...visits,
  ...expenses,
  ...team,
  ...live,
  ...notifications,
  ...setup,
  ...work,
  ...update,
  ...sales,
  ...customers,
  ...money,
  ...office,
  ...survey,
  ...leads,
  ...hr,
  ...redesign,
};
