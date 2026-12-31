# Construction report organizer: source-qualified example flow

Existing guide knowledge is the starting point (source official main 3c37443630dd67c6741ffeb4e027f3a7aa57b578, guide SHA recorded). The actual deployed single-file tool exactly matched the local public Git source SHA 2969262943ee59ff00b01fe298a1325d4ad3b3dceec183c3d0a0376915377bc3. An isolated local Chromium context created a completely synthetic workbook, never read actual user reports, and observed seven new transitions across eight screenshots:

- file selection to parsed rows;
- pending-filter enabled and disabled, without deleting rows;
- editing a Site value, then submitting that row's temporary change;
- scrolling to the batch confirmation, then opening the actual dialog.

The fixture receipt stores screenshot SHA, relative target geometry and independently observed state. Opening the confirmation is explicitly not saving a rule, and typing is not submitting. Unknown bytes, reverse and skipped transitions remain unsupported. These are learned exact public source examples, not arbitrary photography recognition; a new screenshot of a different layout still needs independent evidence. The common state-transition framework, topic draft and local backing store are unchanged. Candidate-packaged Chromium verified all seven source routes, two logical topics, 11 annotations, readable fallback captions, no OCR or VLM or external requests. No live app data is changed.
