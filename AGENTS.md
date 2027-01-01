# Using fancy-slides

Import `SlideViewer` for a saved deck, or use the controlled `DeckEditor` with
`value` and `onChange`. Import the package's `styles.css` in the host. Install
the optional chart/code peers only when those element types are needed; see
README.md for examples and the existing peer ranges.

A deck is untrusted data even when an agent authored it. Whole-element `href`
supports HTTP, HTTPS, mailto, tel and addresses without a scheme. Refused
addresses preserve visible content without creating a link. Editing never
activates these links. This policy does not authorize fetching a picture or
other resource named by a document; the host owns that separate boundary.
