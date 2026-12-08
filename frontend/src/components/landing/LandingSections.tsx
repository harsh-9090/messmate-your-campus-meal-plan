import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Leaf, Wallet, ScanLine, Pause, Play, Plus } from "lucide-react";
import { LandingButton, SectionContainer, SectionHeading, ImageFrame } from "./primitives";

const phrases = ["Roti, please", "Pass the dal", "Ghar ka khana", "Pull up a chair"];
export function BrandMarquee() {
  const [paused, setPaused] = useState(false);
  return (
    <div className="mk-marquee" data-paused={paused}>
      <div className="mk-marquee-window">
        <div className="mk-marquee-track">
          {[0, 1].map((copy) => (
            <div key={copy} className="mk-marquee-group" aria-hidden={copy === 1 || undefined}>
              {phrases.map((phrase) => (
                <span key={phrase}>
                  {phrase}
                  <i aria-hidden="true">✳</i>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <button
        type="button"
        aria-label={paused ? "Play scrolling text" : "Pause scrolling text"}
        onClick={() => setPaused(!paused)}
      >
        {paused ? <Play size={14} /> : <Pause size={14} />}
      </button>
    </div>
  );
}

export function KitchenStory() {
  return (
    <section id="about" className="mk-section mk-story" aria-labelledby="why-heading">
      <SectionContainer>
        <SectionHeading id="why-heading">Not your average mess.</SectionHeading>
        <div className="mk-bento">
          <div className="mk-bento-photo">
            <img
              loading="lazy"
              decoding="async"
              width="1024"
              height="1024"
              src="/images/moms_fresh_cooking.webp"
              srcSet="/images/landing/kitchen-prep-480.webp 480w, /images/moms_fresh_cooking.webp 1024w"
              sizes="(max-width: 35rem) calc(100vw - 2rem), (max-width: 48rem) 46vw, (max-width: 76rem) 36vw, 28rem"
              alt="Vegetables being chopped beside the stove."
            />
            <h3>Home-style food.</h3>
          </div>
          <div className="mk-bento-fresh">
            <Leaf aria-hidden="true" />
            <h3>Freshness &amp; care</h3>
            <p>Fresh vegetables on the chopping board, ready for the stove.</p>
          </div>
          <div className="mk-bento-budget">
            <Wallet aria-hidden="true" />
            <h3>Know your budget</h3>
            <p>Compare plan prices and included meals when you register.</p>
          </div>
          <div className="mk-bento-pass">
            <ScanLine aria-hidden="true" />
            <div>
              <h3>Your dining pass</h3>
              <p>Open your QR in your member account for meal check-in.</p>
            </div>
          </div>
        </div>
      </SectionContainer>
    </section>
  );
}

const steps = [
  [
    "Register online",
    "Add your photo and details, choose a meal plan and start date, then set up your login.",
  ],
  [
    "Visit the mess office",
    "Bring your ID for verification and pay your subscription at the office to activate your membership.",
  ],
  [
    "Bring your digital pass",
    "Once your membership is active, log in and show your QR at the desk during an eligible meal window.",
  ],
];

export function HowToJoin() {
  return (
    <section id="how-it-works" className="mk-section mk-join" aria-labelledby="join-heading">
      <SectionContainer className="mk-join-inner">
        <SectionHeading id="join-heading">How to join the table.</SectionHeading>
        <ol>
          {steps.map(([title, copy], i) => (
            <li key={title}>
              <span aria-hidden="true">0{i + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
            </li>
          ))}
        </ol>
        <Link to="/register" className="mk-inline-link">
          Register as a member <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </SectionContainer>
    </section>
  );
}

export function FoodGallery() {
  return (
    <section className="mk-section mk-gallery" aria-labelledby="gallery-heading">
      <SectionContainer className="mk-gallery-spread">
        <SectionHeading id="gallery-heading">From stove to plate.</SectionHeading>
        <ImageFrame className="mk-gallery-kitchen">
          <div className="mk-gallery-crop">
            <img
              src="/images/mess_kitchen.webp"
              width="1024"
              height="1024"
              loading="lazy"
              alt="A cook at the stove with vegetables on the preparation counter."
            />
          </div>
          <figcaption>At the stove</figcaption>
        </ImageFrame>
        <ImageFrame className="mk-gallery-thali">
          <div className="mk-gallery-crop">
            <img
              src="/images/moms_special_thali.webp"
              width="1024"
              height="1024"
              loading="lazy"
              alt="A thali with folded roti, rice and small bowls of sides."
            />
          </div>
          <figcaption>A closer look at the thali</figcaption>
        </ImageFrame>
      </SectionContainer>
    </section>
  );
}

export function Community() {
  return (
    <section className="mk-community" aria-labelledby="community-heading">
      <SectionContainer className="mk-community-inner">
        <SectionHeading id="community-heading">
          More than a mess. <em>It's your people.</em>
        </SectionHeading>
        <div>
          <p>
            Got a favourite dish? Rate a recent meal in your member account and tell the kitchen
            what hit the spot.
          </p>
          <Link to="/login" className="mk-inline-link">
            Student login <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </SectionContainer>
    </section>
  );
}

const questions = [
  [
    "What do I need to register?",
    "Have a clear profile photo, your contact details, college and date of birth ready. You’ll choose your plan and start date during registration.",
  ],
  [
    "Where can I see meal plan prices?",
    "Available plans, their prices and the meals they include are shown in the plan-selection step of registration.",
  ],
  [
    "Can I start dining as soon as I register?",
    "After registering, visit the mess office to verify your ID and pay your subscription. Your membership and plan dates determine when you can use your pass.",
  ],
  [
    "Can I show a screenshot of my QR?",
    "Open the QR in your member account at check-in. The dining policy requires the live code and prohibits screenshots, printouts and sharing.",
  ],
  [
    "When should I renew?",
    "Renew before your current subscription expires. You can check your subscription and request a renewal from your member account.",
  ],
];

export function LandingFAQ() {
  return (
    <section id="faq" className="mk-section mk-faq" aria-labelledby="faq-heading">
      <SectionContainer className="mk-split">
        <SectionHeading id="faq-heading">
          Frequently asked <br />
          questions.
        </SectionHeading>
        <div>
          {questions.map(([q, a]) => (
            <details key={q} name="landing-faq">
              <summary>
                {q}
                <Plus size={19} aria-hidden="true" />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </SectionContainer>
    </section>
  );
}

export function FinalInvite() {
  return (
    <section className="mk-invite" aria-labelledby="invite-heading">
      <SectionContainer>
        <SectionHeading id="invite-heading">
          College life is complicated. <em>Food shouldn't be.</em>
        </SectionHeading>
        <LandingButton asChild>
          <Link to="/register">
            Join the fam <ArrowUpRight aria-hidden="true" />
          </Link>
        </LandingButton>
      </SectionContainer>
    </section>
  );
}
