import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Doodle, LandingButton, SectionContainer } from "./primitives";

export function LandingHero() {
  return (
    <section className="mk-hero" aria-labelledby="landing-headline">
      <SectionContainer className="mk-hero-spread">
        <div className="mk-hero-copy">
          <h1 id="landing-headline">
            <span className="mk-hero-line">Good food.</span>
            <br />
            <span className="mk-hero-line">Good mood.</span>
            <br />
            <span className="mk-hero-line mk-hero-script">
              Every day.
              <Doodle />
            </span>
          </h1>
          <p>Your daily dose of ghar ka khana. Because college life is complicated enough.</p>
          <div className="mk-hero-actions">
            <LandingButton asChild>
              <Link to="/register">
                Join the fam <ArrowUpRight aria-hidden="true" />
              </Link>
            </LandingButton>
            <a className="mk-timings-link" href="#menu">
              Meal timings <ArrowDown size={17} aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="mk-thali">
          <div className="mk-thali-photo">
            <img
              src="/images/landing/hero-thali-1024.webp"
              srcSet="/images/landing/hero-thali-480.webp 480w, /images/landing/hero-thali-768.webp 768w, /images/landing/hero-thali-1024.webp 1024w"
              sizes="(max-width: 42rem) min(112vw, 32rem), (max-width: 76rem) 62vw, 44rem"
              width="1024"
              height="1024"
              fetchPriority="high"
              alt="A thali of roti and rice surrounded by bowls of dal, vegetables, salad and raita."
            />
          </div>
          <span className="mk-thali-rays" aria-hidden="true">
            <i />
          </span>
        </div>
      </SectionContainer>
    </section>
  );
}
