// The credits on the settings page: everything that ships inside the app and asks to be named.
// The fonts' and Capacitor's licence texts come straight from their packages. React doesn't export its LICENSE
// file, so its MIT text is copied here; credits.test.js checks it still matches node_modules.

import capacitorPluginLicense from '@capacitor/app/LICENSE?raw'
import capacitorLicense from '@capacitor/core/LICENSE?raw'
import instrumentSansLicense from '@fontsource-variable/instrument-sans/LICENSE?raw'
import newsreaderLicense from '@fontsource-variable/newsreader/LICENSE?raw'
import apacheLicense from './licences/apache-2.0.txt?raw'

export const REACT_MIT_LICENSE = `MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`

export const CREDITS = [
  {
    name: 'Newsreader',
    use: 'font for titles and pencil numbers',
    by: 'The Newsreader Project Authors',
    licence: 'SIL Open Font License 1.1',
    text: newsreaderLicense,
  },
  {
    name: 'Instrument Sans',
    use: 'font for all other text',
    by: 'The Instrument Sans Project Authors',
    licence: 'SIL Open Font License 1.1',
    text: instrumentSansLicense,
  },
  {
    name: 'React, React DOM and Scheduler',
    use: 'the code that draws the screens',
    by: 'Meta Platforms, Inc. and affiliates',
    licence: 'MIT License',
    text: REACT_MIT_LICENSE,
  },
  {
    name: 'Capacitor',
    use: 'turns the game into an Android app',
    by: 'Drifty Co.',
    licence: 'MIT License',
    text: capacitorLicense,
  },
  {
    name: 'Capacitor App and Preferences plugins',
    use: 'the back button and saving in the Android app',
    by: 'Ionic',
    licence: 'MIT License',
    text: capacitorPluginLicense,
  },
  {
    name: 'AndroidX, Kotlin, Guava and JSpecify',
    use: 'Android libraries inside the Android app',
    by: 'The Android Open Source Project, JetBrains, Google and others',
    licence: 'Apache License 2.0',
    text: apacheLicense,
  },
]
