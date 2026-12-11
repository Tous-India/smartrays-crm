import ErrorState from "./ErrorState";
import EmptyState from "./EmptyState";
import { View } from "react-native";
import {
  AttendanceSkeletonRow,
  GenericSkeletonRow,
  LeaveSkeletonRow,
  ServiceSkeletonRow,
  TeamSkeletonRow,
} from "./Skeleton";
import { messageFromError } from "../utils/apiError.utils";

/**
 * The three states every list screen has before it has rows (the rule for
 * this app: loading, empty and error are always drawn, never left blank):
 *
 *   isLoading           — placeholders shaped like the rows that are coming
 *   error               — the server's own message, verbatim, and "Try again"
 *   isEmpty (no rows)   — the caller's empty line, e.g. "No leave requests yet"
 *
 * Renders null once there are rows to show; the caller draws them.
 *
 * `skeleton` picks the shape ("service", "leave", "attendance", "team", or
 * the generic two-line card) and `skeletonCount` how many — a screen never
 * writes a loader of its own, which is what keeps them all consistent.
 *
 * 2026-12-11 (redesign B1): the error and empty states are the shared
 * ErrorState (a big "Try again" button) and EmptyState (a picture and the
 * words); `emptyIcon` picks the picture.
 */
const SHAPES = {
  service: ServiceSkeletonRow,
  leave: LeaveSkeletonRow,
  attendance: AttendanceSkeletonRow,
  team: TeamSkeletonRow,
  generic: GenericSkeletonRow,
};

function ListState({ isLoading, error, isEmpty, emptyText, emptyIcon, onRetry, skeleton = "generic", skeletonCount = 3, testID = "list-state" }) {
  if (isLoading) {
    const Row = SHAPES[skeleton] || SHAPES.generic;

    return (
      <View testID={`${testID}-loading`}>
        {Array.from({ length: skeletonCount }, (_, index) => (
          <Row key={index} />
        ))}
      </View>
    );
  }

  if (error) {
    return (
      <ErrorState
        message={messageFromError(error)}
        onRetry={onRetry}
        testID={`${testID}-error`}
        messageTestID={`${testID}-error-message`}
        retryTestID={`${testID}-retry`}
      />
    );
  }

  if (isEmpty) {
    return <EmptyState icon={emptyIcon} text={emptyText} testID={`${testID}-empty`} />;
  }

  return null;
}

export default ListState;
