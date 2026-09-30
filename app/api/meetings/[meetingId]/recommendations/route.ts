import { requireOrganizer } from "../../../../../lib/meetings/capabilities";
import { buildRecommendations } from "../../../../../lib/meetings/recommendations";
import { apiErrorResponse } from "../../../../../lib/meetings/shared";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ meetingId: string }> },
) {
  try {
    const { meetingId } = await params;
    await requireOrganizer(request, meetingId);
    const recommendations = await buildRecommendations(meetingId);
    return Response.json({
      recommendations: recommendations.map((candidate) => ({
        id: candidate.id,
        rank: candidate.rank,
        fairnessScore: candidate.fairnessScore,
        averageTravelMinutes: candidate.averageTravelMinutes,
        longestTravelMinutes: candidate.longestTravelMinutes,
        travelByMember: candidate.travelByMember,
        venue: {
          id: `${candidate.venue.osmType}/${candidate.venue.osmId}`,
          osm: {
            type: candidate.venue.osmType,
            id: candidate.venue.osmId,
          },
          name: candidate.venue.name,
          category: candidate.venue.category,
          activityCategory: candidate.venue.activityCategory,
          location: candidate.venue.location,
          wheelchairAccessible: candidate.venue.wheelchairAccessible,
          budgetFriendly: candidate.venue.budgetFriendly,
          openingHours: candidate.venue.openingHours,
          tags: candidate.venue.tags,
        },
      })),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
