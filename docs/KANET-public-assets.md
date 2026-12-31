# KANET Resource Policy

## Public resources

- assets/tilesets/home-v1.png
- maps/houses/home-v1.json

These files are included in the deployment and
offline cache through tools/public-assets.mjs.

## Private artwork

Purchased Limezu artwork remains in private-art/.
It is excluded from Git and deployment output.
The public game uses its existing fallback graphics.

## Adding new resources

1. Verify the license and redistribution permission.
2. Place approved resources in assets/ or maps/.
3. Update PUBLIC_RESOURCES.
4. Run public resource tests and the deployment build.
5. Verify offline-assets.json.

Empty placeholder folders are not deployment assets.
Private artwork must not be added to PUBLIC_RESOURCES.
