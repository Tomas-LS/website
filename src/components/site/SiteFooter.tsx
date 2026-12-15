import { Link } from "@tanstack/react-router";
import { Linkedin, Mail, Phone } from "lucide-react";

import { renderInlineCopy } from "@/components/site/inline-copy";
import { common, navItems, site } from "@/content/site";
import { plainInlineText } from "@/lib/inline-text";

export function SiteFooter() {
  return (
    <footer className="border-t bg-inverse text-inverse-foreground">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="font-display text-xl font-semibold">{renderInlineCopy(site.name)}</p>
          <p className="mt-1 text-sm text-inverse-muted">
            {renderInlineCopy(site.title)} · {renderInlineCopy(site.specialization)}
          </p>
          <p className="mt-6 max-w-sm text-sm leading-relaxed text-inverse-muted">
            {renderInlineCopy(common.footer.tagline)}
          </p>
        </div>

        <nav aria-label={plainInlineText(common.navigation.footerLabel)}>
          <p className="eyebrow text-inverse-muted">{renderInlineCopy(common.footer.pagesHeading)}</p>
          <ul className="mt-4 space-y-2 text-sm">
            {navItems.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="transition-colors hover:text-accent">
                  {renderInlineCopy(item.label, { links: false })}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="eyebrow text-inverse-muted">{renderInlineCopy(common.footer.contactHeading)}</p>
          <ul className="mt-4 space-y-3 text-sm">
            <li>
              <a
                href={`mailto:${plainInlineText(site.email)}`}
                className="inline-flex items-center gap-2 hover:text-accent"
              >
                <Mail className="size-4" aria-hidden /> {renderInlineCopy(site.email, { links: false })}
              </a>
            </li>
            {site.phone && (
              <li>
                <a
                  href={`tel:${site.phone.replace(/[^\d+]/g, "")}`}
                  className="inline-flex items-center gap-2 hover:text-accent"
                >
                  <Phone className="size-4" aria-hidden /> {renderInlineCopy(site.phone, { links: false })}
                </a>
              </li>
            )}
            {site.linkedin && (
              <li>
                <a
                  href={site.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 hover:text-accent"
                >
                  <Linkedin className="size-4" aria-hidden /> {renderInlineCopy(common.footer.linkedinLabel, { links: false })}
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-inverse-border">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-inverse-muted md:flex-row md:justify-between">
          <p>
            © {new Date().getFullYear()} {renderInlineCopy(site.name)}. {renderInlineCopy(common.footer.allRightsReserved)}
          </p>
          <p className="font-mono">{renderInlineCopy(site.location)}</p>
        </div>
      </div>
    </footer>
  );
}
