import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import type { BrandConfig } from "@/lib/messmate/types";
import { SectionContainer } from "./primitives";

function socialLink(value?: string) {
  try {
    const url = new URL(value?.trim() ?? "");
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function LandingFooter({ brand }: { brand?: BrandConfig }) {
  const address = brand?.address?.trim();
  const hours = brand?.openingHours?.trim();
  const phone = brand?.contactNumber?.trim();
  const dial = phone && /^\+?[\d\s().-]+$/.test(phone) ? phone.replace(/[^\d+]/g, "") : "";
  const socials = [
    ["Instagram", socialLink(brand?.instagramUrl)],
    ["Facebook", socialLink(brand?.facebookUrl)],
  ] as const;
  return (
    <footer className="mk-footer">
      <SectionContainer>
        <div className="mk-footer-main">
          <div>
            <a className="mk-wordmark" href="#landing-top">
              <img src="/apple-touch-icon.png" width="42" height="42" alt="" />
              Mom’s Kitchen
            </a>
            <div className="mk-socials">
              {socials.map(
                ([name, url]) =>
                  url && (
                    <a key={name} href={url} target="_blank" rel="noopener noreferrer">
                      {name}
                      <ArrowUpRight aria-hidden="true" size={15} />
                    </a>
                  ),
              )}
            </div>
          </div>
          {(address || hours || phone) && (
            <div className="mk-footer-contact">
              <h2>Contact</h2>
              {address && <address>{address}</address>}
              {hours && <p>{hours}</p>}
              {phone &&
                (dial && /\d/.test(dial) ? <a href={`tel:${dial}`}>{phone}</a> : <p>{phone}</p>)}
            </div>
          )}
          <nav aria-label="Footer navigation">
            <a href="#about">About us</a>
            <a href="#menu">Meal timings</a>
            <a href="#how-it-works">How to join</a>
            <a href="#faq">FAQ</a>
          </nav>
          <nav aria-label="Student account">
            <Link to="/login">Student login</Link>
            <Link to="/register">Register</Link>
          </nav>
        </div>
        <div className="mk-footer-bottom">
          <small>© {new Date().getFullYear()} Mom’s Kitchen</small>
          <nav aria-label="Policies">
            <Link to="/privacy">Privacy policy</Link>
            <Link to="/terms">Terms of service</Link>
            <Link to="/refunds">Refund policy</Link>
          </nav>
        </div>
      </SectionContainer>
    </footer>
  );
}
