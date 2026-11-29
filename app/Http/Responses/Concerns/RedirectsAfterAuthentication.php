<?php

namespace App\Http\Responses\Concerns;

use Illuminate\Http\Request;

trait RedirectsAfterAuthentication
{
    /**
     * Get the path the user lands on after authenticating. Platform administrators have their own panel.
     */
    protected function redirectPathAfterAuthentication(Request $request, string $redirect): string
    {
        $this->forgetIntendedPortalUrl($request);

        if ($request->user()?->usaPanelPlataforma()) {
            return route('plataforma.dashboard', absolute: false);
        }

        return $redirect;
    }

    /**
     * The session is shared with the client portal, so the pending URL may be a portal page
     * the staff user can't open (it would send them to the portal login): drop it.
     */
    private function forgetIntendedPortalUrl(Request $request): void
    {
        $intended = $request->session()->get('url.intended');
        $path = is_string($intended) ? (string) parse_url($intended, PHP_URL_PATH) : '';

        if (str_starts_with($path, '/portal/')) {
            $request->session()->forget('url.intended');
        }
    }
}
