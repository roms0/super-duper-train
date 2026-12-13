<script lang="ts">
	import { Button } from '$lib/components/ui/button/index.js';
	import type { Arrangement } from '$lib/generate.js';
	import { decodeArrangement } from '$lib/codec.js';
	import Preview from '$lib/Preview.svelte';

	let arrangement = $state<Arrangement | null>(null);
	let error = $state<string | null>(null);
	let input = $state<HTMLInputElement | null>(null);

	function isArrangement(value: unknown): value is Arrangement {
		if (typeof value !== 'object' || value === null) return false;
		const { s, data } = value as { s?: unknown; data?: unknown };
		if (typeof s !== 'number' || !Array.isArray(data)) return false;
		return data.every((item) => {
			if (typeof item !== 'object' || item === null) return false;
			const cell = item as Record<string, unknown>;
			return (
				typeof cell.w === 'string' &&
				typeof cell.q === 'string' &&
				typeof cell.direction === 'number' &&
				typeof cell.column === 'number' &&
				typeof cell.row === 'number'
			);
		});
	}

	async function onFile(event: Event) {
		const file = (event.target as HTMLInputElement).files?.[0];
		if (!file) return;
		error = null;
		try {
			const parsed: unknown = JSON.parse(await file.text());
			if (!isArrangement(parsed) || parsed.data.length === 0) {
				error = 'не удалось разобрать файл кроссворда';
				arrangement = null;
				return;
			}
			arrangement = decodeArrangement(parsed);
		} catch {
			error = 'файл не является корректным json';
			arrangement = null;
		}
	}
</script>

{#if arrangement}
	<Preview {arrangement} />
{:else}
	<main class="flex h-full items-center justify-center overflow-hidden p-4">
		<div class="flex flex-col items-center gap-3 text-center">
			<Button
				variant="secondary"
				size="sm"
				onclick={() => input?.click()}
				aria-label="выбрать .json"
				title="выбрать .json"
			>
				выбрать .json
			</Button>
			{#if error}
				<p class="text-xs text-destructive">{error}</p>
			{/if}
			<input
				bind:this={input}
				type="file"
				accept="application/json,.json"
				class="hidden"
				onchange={onFile}
			/>
		</div>
	</main>
{/if}
