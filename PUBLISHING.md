# Publishing

Run the full prepublish verification:

```bash
npm run prepublish:check
```

Publish all workspace packages:

```bash
npm login
npm run publish:public
```

Notes:

- The root workspace is private and is not published.
- Scoped packages require publish access to the `@browser-compat` npm scope.
- The first public publish for scoped packages must use `--access public`; this
  is already encoded in each package's `publishConfig`.
- Publish scripts force `https://registry.npmjs.org/` so local npm mirror
  configuration does not accidentally publish to a mirror registry.
- Package tarballs are restricted to `dist`, `package.json`, and package
  `README.md` files through each package's `files` field.
