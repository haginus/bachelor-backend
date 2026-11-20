import en from './en';
import ro from './ro';

// Both languages must provide the same keys, including plural categories.
const resources = { en, ro: ro satisfies typeof en };
export default resources;
