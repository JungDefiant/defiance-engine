# Shared docs 
(submitted with prompt as a `.txt` file, I added markdown for easier read)

## 1. package.json:
```json
{
	"name": "",
	"version": "0.0.0",
	"type": "module",
	"scripts": {
		"dev": "vite",
		"build": "tsc && vite build --base=/",
		"build-pages": "tsc && vite build --base=/defiance-engine/",
		"build-itch": "tsc && vite build",
		"preview": "vite preview",
		"generateOhm": "npx ohm generateBundles --withTypes --esm 'src/parser/*.ohm'",
		"test": "vitest",
		"test:run": "vitest run"
	},
	"dependencies": {
		"@babylonjs/addons": "^8.56.2",
		"@babylonjs/core": "^8.56.2",
		"@babylonjs/gui": "^8.56.2",
		"@babylonjs/inspector": "^8.56.2",
		"@babylonjs/loaders": "^8.56.2",
		"babylonjs": "^9.22.1",
		"bitecs": "^0.4.0",
		"heap-js": "^2.7.1",
		"ohm-js": "^17.0.0",
		"recast-navigation": "^0.43.1",
		"reflect-metadata": "^0.2.2",
		"tsx": "^4.23.0",
		"tsyringe": "^4.10.0",
		"vite-tsconfig-paths": "^6.1.1"
	},
	"devDependencies": {
		"@ohm-js/cli": "^2.0.1",
		"@types/node": "^24.11.0",
		"esbuild": "^0.28.1",
		"queue-typescript": "^1.0.1",
		"typescript": "~5.9.3",
		"vite": "^8.0.16",
		"vitest": "^5.1.2"
	},
	"allowScripts": {
		"babylonjs@9.22.1": true,
		"esbuild@0.28.2": true
	}
}
```

## 2. tsconfig.json:
```json
{
  "compilerOptions": {
    "outDir": "dist",
    "target": "es6",
    "useDefineForClassFields": true,
    "lib": [
      "ES2020",
      "DOM",
      "DOM.Iterable",
      "ES6"
    ],
    "types": [
      "@babylonjs/core",
      "@babylonjs/loaders"
    ],
    "module": "ESNext",
    "skipLibCheck": true,

    // Bundler
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "isolatedModules": true,
    "forceConsistentCasingInFileNames": true,
    "noEmit": true,
    "jsx": "react-jsx",

    // Linting
    "strict": true,
    "sourceMap": true,
    "resolveJsonModule": true,
    "esModuleInterop": true,
    "noUnusedLocals": false,
    "noUnusedParameters": false,
    "noImplicitReturns": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,

    "paths": {
      "src/*": [
        "./src/*"
      ]
    }
  },
  "include": [
    "src"
  ]
}
```

## 3. vite.config.js:
```js
import { defineConfig } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  base: '',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true
  },
  server: {
    host: true
  },
  resolve: {
    tsconfigPaths: true
  }
});
```

## 4. vitest.config.js
```js
//File inclusion reasoning: in case we wnat to add test-specific options to line 912 in`setupFiles`, 
//`npx vitest` runs fine without this config

import { defineConfig } from 'vitest/config';

export default defineConfig({
    resolve: {
        tsconfigPaths: true,
    },
    test: {
        environment: 'node',
        include: ['src/**/*.test.ts'],
        setupFiles: ['./vitest.setup.ts'],
    },
});
```

## 5. vitest.setup.ts:
```js
import 'reflect-metadata';
```