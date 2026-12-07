import { Activity, Anchor, Wind } from "lucide-react";
import { BreathingStudio } from "@/components/relax/breathing-studio";
import { Grounding, Routines } from "@/components/relax/routines";
import { getDictionary } from "@/lib/i18n/server";

export const metadata = { title: "Relax" };

/**
 * Relax: a breathing studio with three cinematic scenes, short movement
 * routines you can do in a chair, and a 5-4-3-2-1 grounding exercise.
 * Open to everyone, no account needed.
 */
export default async function RelaxPage() {
  const { t } = await getDictionary();
  const r = t.relax;
  const sections = [
    { id: "breathe", icon: Wind, title: r.sections.breathe },
    { id: "move", icon: Activity, title: r.sections.move },
    { id: "ground", icon: Anchor, title: r.sections.ground },
  ];
  return (
    <div className="wrap flex flex-col gap-14 py-10 lg:py-14">
      <header className="flex flex-col gap-4">
        <h1 className="text-[2.4rem] leading-tight font-semibold tracking-tight sm:text-[2.8rem]">
          {r.title}
        </h1>
        <p className="max-w-2xl text-lg text-ink/80">{r.subtitle}</p>
        <nav aria-label={r.title} className="flex flex-wrap gap-2">
          {sections.map(({ id, icon: Icon, title }) => (
            <a
              key={id}
              href={`#${id}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-canvas px-4 font-semibold hover:border-action hover:text-action"
            >
              <Icon className="size-4 text-action" aria-hidden="true" />
              {title}
            </a>
          ))}
        </nav>
      </header>

      <section
        id="breathe"
        aria-labelledby="breathe-title"
        className="flex scroll-mt-24 flex-col gap-5"
      >
        <h2
          id="breathe-title"
          className="text-2xl font-semibold tracking-tight"
        >
          {r.sections.breathe}
        </h2>
        <BreathingStudio />
      </section>

      <section
        id="move"
        aria-labelledby="move-title"
        className="flex scroll-mt-24 flex-col gap-3"
      >
        <h2 id="move-title" className="text-2xl font-semibold tracking-tight">
          {r.sections.move}
        </h2>
        <p className="text-ink/80">{r.moveIntro}</p>
        <Routines />
      </section>

      <section
        id="ground"
        aria-labelledby="ground-title"
        className="flex scroll-mt-24 flex-col gap-3"
      >
        <h2 id="ground-title" className="text-2xl font-semibold tracking-tight">
          {r.sections.ground}
        </h2>
        <p className="text-ink/80">{r.groundIntro}</p>
        <Grounding />
      </section>
    </div>
  );
}
