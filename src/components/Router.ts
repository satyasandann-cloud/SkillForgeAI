export function navigateTo(path: string) {
    history.pushState({}, "", path);

    window.dispatchEvent(new Event("popstate"));
}