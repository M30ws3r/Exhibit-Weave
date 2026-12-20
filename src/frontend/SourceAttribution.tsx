import React from 'react';
import { Image, Inline, Link, Text } from '@forge/react';

/**
 * Attribution required by some data providers (DDB: "Powered by Deutsche Digitale Bibliothek",
 * logo linked to the DDB homepage). The logo is the unaltered official DDB logo served from
 * www.deutsche-digitale-bibliothek.de (declared under permissions.external.images in manifest.yml).
 * The text label is always shown too, so the attribution survives if the hashed asset URL changes.
 * Do not redraw or crop the logo (DDB rule).
 */
export const DDB_API_LOGO_URL: string | undefined =
  'https://www.deutsche-digitale-bibliothek.de/assets/ddb-logo-lg-09861113a626a68e170a03d1cba40d51.svg';

export function SourceAttribution({ attribution }: { attribution?: { text: string; href: string } }) {
  if (!attribution) return null;
  const isDdb = attribution.href.startsWith('https://www.deutsche-digitale-bibliothek.de/');
  return (
    <Inline space="space.100" alignBlock="center">
      {isDdb && DDB_API_LOGO_URL && (
        <Link href={attribution.href} openNewTab>
          <Image src={DDB_API_LOGO_URL} alt="Deutsche Digitale Bibliothek" size="xsmall" />
        </Link>
      )}
      <Link href={attribution.href} openNewTab>
        {attribution.text}
      </Link>
      {isDdb && <Text size="small" color="color.text.subtlest">Metadata CC0 · images not shown</Text>}
    </Inline>
  );
}
