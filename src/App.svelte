<script lang="ts">
	import FilePlus from '@lucide/svelte/icons/file-plus';
	import bunny from '../pics/bunny.webp';
	import { Button } from '$lib/components/ui/button/index.js';
	import Create from '$lib/Create.svelte';
	import PlayView from '$lib/Play.svelte';

	const path = window.location.pathname.replace(/\/$/, '');
	const isCreate = path === '/create';
</script>

<div class="flex h-dvh flex-col overflow-hidden overscroll-none">
	<nav class="flex shrink-0 items-center gap-1 border-b bg-background px-2 py-1.5">
		<Button
			href="/create"
			variant={isCreate ? 'secondary' : 'ghost'}
			size="sm"
			aria-current={isCreate ? 'page' : undefined}
		>
			<FilePlus />
			создать
		</Button>
		<Button
			href="/"
			variant={isCreate ? 'ghost' : 'secondary'}
			size="sm"
			aria-current={isCreate ? undefined : 'page'}
		>
			<img
				src={bunny}
				alt=""
				draggable="false"
				class="h-4 w-4 object-contain [image-rendering:pixelated]"
			/>
			alinkcrossworld
		</Button>
	</nav>
	<div class="flex min-h-0 flex-1 flex-col">
		{#if isCreate}
			<Create />
		{:else}
			<PlayView />
		{/if}
	</div>
</div>
