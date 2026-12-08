import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useLandingMotion } from "@/components/landing/useLandingMotion";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { LandingHero } from "@/components/landing/LandingHero";
import { MealTimings } from "@/components/landing/MealTimings";
import {
  BrandMarquee,
  KitchenStory,
  HowToJoin,
  FoodGallery,
  Community,
  LandingFAQ,
  FinalInvite,
} from "@/components/landing/LandingSections";
import { LandingFooter } from "@/components/landing/LandingFooter";
import landingCss from "@/components/landing/landing.css?url";
import { configApi } from "@/lib/messmate/api";

const title = "Mom’s Kitchen | Student Meal Plans";
const description =
  "Explore meal timings, choose a student meal plan, and learn how to join Mom’s Kitchen.";
const freshness = 60 * 60 * 1000;

// The public timetable and footer must not hold the registration entry point open.
async function readConfig<T>(read: (signal: AbortSignal) => Promise<T>) {
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 3000);
  try {
    return await read(controller.signal);
  } finally {
    clearTimeout(deadline);
  }
}

export const Route = createFileRoute("/")({
  loader: async () => {
    const [windows, brand] = await Promise.allSettled([
      readConfig(configApi.listWindows),
      readConfig(configApi.getBrandConfig),
    ]);
    return {
      windows: windows.status === "fulfilled" ? windows.value : null,
      brand: brand.status === "fulfilled" ? brand.value : null,
      fetchedAt: Date.now(),
    };
  },
  head: () => ({
    links: [{ rel: "stylesheet", href: landingCss }],
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  const motionRef = useLandingMotion();
  const initial = Route.useLoaderData();
  const schedule = useQuery({
    queryKey: ["windows"],
    queryFn: () => readConfig(configApi.listWindows),
    initialData: initial.windows ?? undefined,
    initialDataUpdatedAt: initial.fetchedAt,
    staleTime: freshness,
    refetchInterval: freshness,
    refetchOnMount: initial.windows === null ? "always" : true,
  });
  const brand = useQuery({
    queryKey: ["brandConfig"],
    queryFn: () => readConfig(configApi.getBrandConfig),
    initialData: initial.brand ?? undefined,
    initialDataUpdatedAt: initial.fetchedAt,
    staleTime: freshness,
  });
  return (
    <div ref={motionRef} id="landing-top" className="mk-landing min-h-screen">
      <span className="mk-nav-edge" aria-hidden="true" />
      <LandingHeader />
      <main id="landing-main" tabIndex={-1}>
        <LandingHero />
        <BrandMarquee />
        <MealTimings
          windows={schedule.data}
          loading={schedule.isPending && schedule.fetchStatus === "fetching"}
          failed={
            schedule.isError ||
            schedule.fetchStatus === "paused" ||
            (initial.windows === null && schedule.dataUpdatedAt < initial.fetchedAt)
          }
          fresh={!schedule.isStale}
          retry={() => void schedule.refetch()}
        />
        <KitchenStory />
        <HowToJoin />
        <FoodGallery />
        <Community />
        <LandingFAQ />
        <FinalInvite />
      </main>
      <LandingFooter brand={brand.data} />
    </div>
  );
}
