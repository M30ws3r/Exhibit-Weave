import React from 'react';
import { Image, Inline, Link, Text } from '@forge/react';

/**
 * Attribution required by some data providers (DDB: "Powered by Deutsche Digitale Bibliothek",
 * logo linked to the DDB homepage). Shown as text + link until the official API logo URL is set.
 *
 * To show the official logo: put the image address of the English API logo from
 * https://www.deutsche-digitale-bibliothek.de/content/logos into DDB_API_LOGO_URL and add its host
 * under permissions.external.images in manifest.yml. Do not redraw or crop the logo (DDB rule).
 */
export const DDB_API_LOGO_URL: string | undefined = undefined;

export function SourceAttribution({ attribution }: { attribution?: { text: string; href: string } }) {
  if (!attribution) return null;
  const isDdb = attribution.href.startsWith('https://www.deutsche-digitale-bibliothek.de/');
  return (
    <Inline space="space.100" alignBlock="center">
      {isDdb && DDB_API_LOGO_URL ? (
        <Link href={attribution.href} openNewTab>
          <Image src={DDB_API_LOGO_URL} alt={attribution.text} size="small" />
        </Link>
      ) : (
        <Link href={attribution.href} openNewTab>
          {attribution.text}
        </Link>
      )}
      {isDdb && <Text size="small" color="color.text.subtlest">Metadata CC0 · images not shown</Text>}
    </Inline>
  );
}
