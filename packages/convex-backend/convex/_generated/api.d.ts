/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";
import type * as auth from "../auth.js";
import type * as calorieLogs_createCalorieLog from "../calorieLogs/createCalorieLog.js";
import type * as calorieLogs_deleteCalorieLog from "../calorieLogs/deleteCalorieLog.js";
import type * as calorieLogs_listCalorieLogs from "../calorieLogs/listCalorieLogs.js";
import type * as calorieLogs_updateCalorieLog from "../calorieLogs/updateCalorieLog.js";
import type * as challenges_deleteStepChallenge from "../challenges/deleteStepChallenge.js";
import type * as challenges_generateChallengeImageUploadUrl from "../challenges/generateChallengeImageUploadUrl.js";
import type * as challenges_myStepChallenge from "../challenges/myStepChallenge.js";
import type * as challenges_setStepChallenge from "../challenges/setStepChallenge.js";
import type * as challenges_stepChallengeForWeek from "../challenges/stepChallengeForWeek.js";
import type * as dailyActivity_listMyDailyActivity from "../dailyActivity/listMyDailyActivity.js";
import type * as dailyActivity_setDailyActivity from "../dailyActivity/setDailyActivity.js";
import type * as ems_access from "../ems/access.js";
import type * as ems_assessmentGuides from "../ems/assessmentGuides.js";
import type * as ems_chat from "../ems/chat.js";
import type * as ems_chatData from "../ems/chatData.js";
import type * as ems_config from "../ems/config.js";
import type * as ems_debrief from "../ems/debrief.js";
import type * as ems_debriefAction from "../ems/debriefAction.js";
import type * as ems_evaluation from "../ems/evaluation.js";
import type * as ems_guards from "../ems/guards.js";
import type * as ems_openai from "../ems/openai.js";
import type * as ems_profileByUser from "../ems/profileByUser.js";
import type * as ems_prompts from "../ems/prompts.js";
import type * as ems_realtime from "../ems/realtime.js";
import type * as ems_realtimeData from "../ems/realtimeData.js";
import type * as ems_scenarios_registry from "../ems/scenarios/registry.js";
import type * as ems_scenarios_select from "../ems/scenarios/select.js";
import type * as ems_scenarios_types from "../ems/scenarios/types.js";
import type * as ems_scenarios_validate from "../ems/scenarios/validate.js";
import type * as ems_sessions from "../ems/sessions.js";
import type * as ems_simulationContext from "../ems/simulationContext.js";
import type * as ems_transcripts from "../ems/transcripts.js";
import type * as ems_usage from "../ems/usage.js";
import type * as feed_weeklyFeed from "../feed/weeklyFeed.js";
import type * as friends_listFriends from "../friends/listFriends.js";
import type * as friends_removeFriend from "../friends/removeFriend.js";
import type * as friends_reorderFriends from "../friends/reorderFriends.js";
import type * as friends_respondToFriendRequest from "../friends/respondToFriendRequest.js";
import type * as friends_sendFriendRequest from "../friends/sendFriendRequest.js";
import type * as habits_createHabit from "../habits/createHabit.js";
import type * as habits_deleteHabit from "../habits/deleteHabit.js";
import type * as habits_listHabitsForCurrentUser from "../habits/listHabitsForCurrentUser.js";
import type * as habits_reorderHabits from "../habits/reorderHabits.js";
import type * as habits_setHabitCompletion from "../habits/setHabitCompletion.js";
import type * as habits_updateHabit from "../habits/updateHabit.js";
import type * as home_bootstrap from "../home/bootstrap.js";
import type * as http from "../http.js";
import type * as intake_createIntakeListItem from "../intake/createIntakeListItem.js";
import type * as intake_deleteIntakeListItem from "../intake/deleteIntakeListItem.js";
import type * as intake_listIntakeListItemsForCurrentUser from "../intake/listIntakeListItemsForCurrentUser.js";
import type * as intake_setIntakeListItemCompletion from "../intake/setIntakeListItemCompletion.js";
import type * as intake_updateIntakeListItem from "../intake/updateIntakeListItem.js";
import type * as lib_activeOrderIndex from "../lib/activeOrderIndex.js";
import type * as lib_currentProfile from "../lib/currentProfile.js";
import type * as lib_dateKey from "../lib/dateKey.js";
import type * as lib_friendships from "../lib/friendships.js";
import type * as lib_macros from "../lib/macros.js";
import type * as lib_passwordCrypto from "../lib/passwordCrypto.js";
import type * as lib_stepChallenge from "../lib/stepChallenge.js";
import type * as lib_wod from "../lib/wod.js";
import type * as liftMaxes_deleteLiftMax from "../liftMaxes/deleteLiftMax.js";
import type * as liftMaxes_listLiftMaxes from "../liftMaxes/listLiftMaxes.js";
import type * as liftMaxes_setLiftMax from "../liftMaxes/setLiftMax.js";
import type * as priorities_assignPriorityToProject from "../priorities/assignPriorityToProject.js";
import type * as priorities_createPriority from "../priorities/createPriority.js";
import type * as priorities_deletePriority from "../priorities/deletePriority.js";
import type * as priorities_listDonePriorities from "../priorities/listDonePriorities.js";
import type * as priorities_listPrioritiesByProject from "../priorities/listPrioritiesByProject.js";
import type * as priorities_listPrioritiesForCurrentUser from "../priorities/listPrioritiesForCurrentUser.js";
import type * as priorities_reorderActivePriorities from "../priorities/reorderActivePriorities.js";
import type * as priorities_reorderPriorities from "../priorities/reorderPriorities.js";
import type * as priorities_setPriorityActive from "../priorities/setPriorityActive.js";
import type * as priorities_setPriorityStatus from "../priorities/setPriorityStatus.js";
import type * as priorities_unassignPriorityFromProject from "../priorities/unassignPriorityFromProject.js";
import type * as priorities_updatePriority from "../priorities/updatePriority.js";
import type * as profile from "../profile.js";
import type * as projects_createProject from "../projects/createProject.js";
import type * as projects_deleteProject from "../projects/deleteProject.js";
import type * as projects_listProjectsForCurrentUser from "../projects/listProjectsForCurrentUser.js";
import type * as projects_reorderProjects from "../projects/reorderProjects.js";
import type * as projects_updateProject from "../projects/updateProject.js";
import type * as resumes_createResume from "../resumes/createResume.js";
import type * as resumes_deleteResume from "../resumes/deleteResume.js";
import type * as resumes_duplicateResume from "../resumes/duplicateResume.js";
import type * as resumes_getResume from "../resumes/getResume.js";
import type * as resumes_listResumes from "../resumes/listResumes.js";
import type * as resumes_renameResume from "../resumes/renameResume.js";
import type * as resumes_requireResume from "../resumes/requireResume.js";
import type * as resumes_updateResumeContent from "../resumes/updateResumeContent.js";
import type * as savedMeals_createSavedMeal from "../savedMeals/createSavedMeal.js";
import type * as savedMeals_deleteSavedMeal from "../savedMeals/deleteSavedMeal.js";
import type * as savedMeals_listSavedMeals from "../savedMeals/listSavedMeals.js";
import type * as savedMeals_updateSavedMeal from "../savedMeals/updateSavedMeal.js";
import type * as tasks from "../tasks.js";
import type * as weightLogs_deleteWeightLog from "../weightLogs/deleteWeightLog.js";
import type * as weightLogs_listWeightLogs from "../weightLogs/listWeightLogs.js";
import type * as weightLogs_setWeightLog from "../weightLogs/setWeightLog.js";
import type * as wods_getWod from "../wods/getWod.js";
import type * as wods_getWodSchedule from "../wods/getWodSchedule.js";
import type * as wods_listWods from "../wods/listWods.js";
import type * as wods_seedIfEmpty from "../wods/seedIfEmpty.js";
import type * as wods_setWodSchedule from "../wods/setWodSchedule.js";
import type * as wods_updateWod from "../wods/updateWod.js";
import type * as workoutLogs_createWorkoutLog from "../workoutLogs/createWorkoutLog.js";
import type * as workoutLogs_deleteWorkoutLog from "../workoutLogs/deleteWorkoutLog.js";
import type * as workoutLogs_listWorkoutLogs from "../workoutLogs/listWorkoutLogs.js";
import type * as workoutLogs_updateWorkoutLog from "../workoutLogs/updateWorkoutLog.js";

/**
 * A utility for referencing Convex functions in your app's API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  "calorieLogs/createCalorieLog": typeof calorieLogs_createCalorieLog;
  "calorieLogs/deleteCalorieLog": typeof calorieLogs_deleteCalorieLog;
  "calorieLogs/listCalorieLogs": typeof calorieLogs_listCalorieLogs;
  "calorieLogs/updateCalorieLog": typeof calorieLogs_updateCalorieLog;
  "challenges/deleteStepChallenge": typeof challenges_deleteStepChallenge;
  "challenges/generateChallengeImageUploadUrl": typeof challenges_generateChallengeImageUploadUrl;
  "challenges/myStepChallenge": typeof challenges_myStepChallenge;
  "challenges/setStepChallenge": typeof challenges_setStepChallenge;
  "challenges/stepChallengeForWeek": typeof challenges_stepChallengeForWeek;
  "dailyActivity/listMyDailyActivity": typeof dailyActivity_listMyDailyActivity;
  "dailyActivity/setDailyActivity": typeof dailyActivity_setDailyActivity;
  "ems/access": typeof ems_access;
  "ems/assessmentGuides": typeof ems_assessmentGuides;
  "ems/chat": typeof ems_chat;
  "ems/chatData": typeof ems_chatData;
  "ems/config": typeof ems_config;
  "ems/debrief": typeof ems_debrief;
  "ems/debriefAction": typeof ems_debriefAction;
  "ems/evaluation": typeof ems_evaluation;
  "ems/guards": typeof ems_guards;
  "ems/openai": typeof ems_openai;
  "ems/profileByUser": typeof ems_profileByUser;
  "ems/prompts": typeof ems_prompts;
  "ems/realtime": typeof ems_realtime;
  "ems/realtimeData": typeof ems_realtimeData;
  "ems/scenarios/registry": typeof ems_scenarios_registry;
  "ems/scenarios/select": typeof ems_scenarios_select;
  "ems/scenarios/types": typeof ems_scenarios_types;
  "ems/scenarios/validate": typeof ems_scenarios_validate;
  "ems/sessions": typeof ems_sessions;
  "ems/simulationContext": typeof ems_simulationContext;
  "ems/transcripts": typeof ems_transcripts;
  "ems/usage": typeof ems_usage;
  "feed/weeklyFeed": typeof feed_weeklyFeed;
  "friends/listFriends": typeof friends_listFriends;
  "friends/removeFriend": typeof friends_removeFriend;
  "friends/reorderFriends": typeof friends_reorderFriends;
  "friends/respondToFriendRequest": typeof friends_respondToFriendRequest;
  "friends/sendFriendRequest": typeof friends_sendFriendRequest;
  "habits/createHabit": typeof habits_createHabit;
  "habits/deleteHabit": typeof habits_deleteHabit;
  "habits/listHabitsForCurrentUser": typeof habits_listHabitsForCurrentUser;
  "habits/reorderHabits": typeof habits_reorderHabits;
  "habits/setHabitCompletion": typeof habits_setHabitCompletion;
  "habits/updateHabit": typeof habits_updateHabit;
  "home/bootstrap": typeof home_bootstrap;
  http: typeof http;
  "intake/createIntakeListItem": typeof intake_createIntakeListItem;
  "intake/deleteIntakeListItem": typeof intake_deleteIntakeListItem;
  "intake/listIntakeListItemsForCurrentUser": typeof intake_listIntakeListItemsForCurrentUser;
  "intake/setIntakeListItemCompletion": typeof intake_setIntakeListItemCompletion;
  "intake/updateIntakeListItem": typeof intake_updateIntakeListItem;
  "lib/activeOrderIndex": typeof lib_activeOrderIndex;
  "lib/currentProfile": typeof lib_currentProfile;
  "lib/dateKey": typeof lib_dateKey;
  "lib/friendships": typeof lib_friendships;
  "lib/macros": typeof lib_macros;
  "lib/passwordCrypto": typeof lib_passwordCrypto;
  "lib/stepChallenge": typeof lib_stepChallenge;
  "lib/wod": typeof lib_wod;
  "liftMaxes/deleteLiftMax": typeof liftMaxes_deleteLiftMax;
  "liftMaxes/listLiftMaxes": typeof liftMaxes_listLiftMaxes;
  "liftMaxes/setLiftMax": typeof liftMaxes_setLiftMax;
  "priorities/assignPriorityToProject": typeof priorities_assignPriorityToProject;
  "priorities/createPriority": typeof priorities_createPriority;
  "priorities/deletePriority": typeof priorities_deletePriority;
  "priorities/listDonePriorities": typeof priorities_listDonePriorities;
  "priorities/listPrioritiesByProject": typeof priorities_listPrioritiesByProject;
  "priorities/listPrioritiesForCurrentUser": typeof priorities_listPrioritiesForCurrentUser;
  "priorities/reorderActivePriorities": typeof priorities_reorderActivePriorities;
  "priorities/reorderPriorities": typeof priorities_reorderPriorities;
  "priorities/setPriorityActive": typeof priorities_setPriorityActive;
  "priorities/setPriorityStatus": typeof priorities_setPriorityStatus;
  "priorities/unassignPriorityFromProject": typeof priorities_unassignPriorityFromProject;
  "priorities/updatePriority": typeof priorities_updatePriority;
  profile: typeof profile;
  "projects/createProject": typeof projects_createProject;
  "projects/deleteProject": typeof projects_deleteProject;
  "projects/listProjectsForCurrentUser": typeof projects_listProjectsForCurrentUser;
  "projects/reorderProjects": typeof projects_reorderProjects;
  "projects/updateProject": typeof projects_updateProject;
  "resumes/createResume": typeof resumes_createResume;
  "resumes/deleteResume": typeof resumes_deleteResume;
  "resumes/duplicateResume": typeof resumes_duplicateResume;
  "resumes/getResume": typeof resumes_getResume;
  "resumes/listResumes": typeof resumes_listResumes;
  "resumes/renameResume": typeof resumes_renameResume;
  "resumes/requireResume": typeof resumes_requireResume;
  "resumes/updateResumeContent": typeof resumes_updateResumeContent;
  "savedMeals/createSavedMeal": typeof savedMeals_createSavedMeal;
  "savedMeals/deleteSavedMeal": typeof savedMeals_deleteSavedMeal;
  "savedMeals/listSavedMeals": typeof savedMeals_listSavedMeals;
  "savedMeals/updateSavedMeal": typeof savedMeals_updateSavedMeal;
  tasks: typeof tasks;
  "weightLogs/deleteWeightLog": typeof weightLogs_deleteWeightLog;
  "weightLogs/listWeightLogs": typeof weightLogs_listWeightLogs;
  "weightLogs/setWeightLog": typeof weightLogs_setWeightLog;
  "wods/getWod": typeof wods_getWod;
  "wods/getWodSchedule": typeof wods_getWodSchedule;
  "wods/listWods": typeof wods_listWods;
  "wods/seedIfEmpty": typeof wods_seedIfEmpty;
  "wods/setWodSchedule": typeof wods_setWodSchedule;
  "wods/updateWod": typeof wods_updateWod;
  "workoutLogs/createWorkoutLog": typeof workoutLogs_createWorkoutLog;
  "workoutLogs/deleteWorkoutLog": typeof workoutLogs_deleteWorkoutLog;
  "workoutLogs/listWorkoutLogs": typeof workoutLogs_listWorkoutLogs;
  "workoutLogs/updateWorkoutLog": typeof workoutLogs_updateWorkoutLog;
}>;
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;
