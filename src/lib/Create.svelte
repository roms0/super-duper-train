<script lang="ts">
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Download from '@lucide/svelte/icons/download';
	import Upload from '@lucide/svelte/icons/upload';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { Textarea } from '$lib/components/ui/textarea/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { logGenerated, type Arrangement, type GeneratedItem } from '$lib/generate.js';
	import { decodeText, encodeArrangement } from '$lib/codec.js';

	type Row = { word: string; question: string };

	const MAX_ROWS = 20;

	let rows = $state<Row[]>([{ word: '', question: '' }]);
	let arrangement = $state<Arrangement | null>(null);
	let failed = $state(false);
	let filledCount = $derived(
		rows.filter((row) => row.word.trim() !== '' && row.question.trim() !== '').length
	);

	// Новая строка появляется сама, как только заполнена последняя.
	$effect(() => {
		if (filledCount !== rows.length) return;
		if (rows.length >= MAX_ROWS) return;
		rows.push({ word: '', question: '' });
	});

	function removeRow(index: number) {
		if (rows.length > 1) {
			rows.splice(index, 1);
		} else {
			rows[0] = { word: '', question: '' };
		}
	}

	function generate() {
		const payload: GeneratedItem[] = rows
			.filter((row) => row.word.trim() !== '' && row.question.trim() !== '')
			.map((row) => ({ w: row.word, q: row.question }));
		if (payload.length < 2) {
			arrangement = null;
			failed = false;
			return;
		}
		try {
			arrangement = logGenerated(payload);
			failed = false;
		} catch {
			arrangement = null;
			failed = true;
		}
	}

	// Раскладка пересобирается сама, когда набор слов меняется.
	let wordsKey = $derived(
		JSON.stringify(
			rows
				.filter((row) => row.word.trim() !== '' && row.question.trim() !== '')
				.map((row) => [row.word, row.question])
		)
	);

	$effect(() => {
		void wordsKey;
		const timer = setTimeout(generate, 300);
		return () => clearTimeout(timer);
	});

	function download() {
		if (!arrangement) return;
		const json = JSON.stringify(encodeArrangement(arrangement), null, 2);
		const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = `${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
		link.click();
		URL.revokeObjectURL(url);
	}

	let fileInput = $state<HTMLInputElement | null>(null);

	async function loadFile(event: Event) {
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		try {
			const parsed: unknown = JSON.parse(await file.text());
			const data = (parsed as { data?: unknown })?.data;
			if (!Array.isArray(data)) return;
			const loaded = data
				.filter(
					(item): item is { w: string; q: string } =>
						typeof item === 'object' &&
						item !== null &&
						typeof (item as { w?: unknown }).w === 'string' &&
						typeof (item as { q?: unknown }).q === 'string'
				)
				.map((item) => ({ word: decodeText(item.w), question: decodeText(item.q) }));
			rows = loaded.length ? loaded : [{ word: '', question: '' }];
		} catch {
			// некорректный json — оставляем таблицу как есть
		}
	}
</script>

<main class="flex h-full flex-col gap-3 overflow-hidden p-4">
	<div class="flex shrink-0 items-center gap-2">
		<Button
			variant="outline"
			size="sm"
			onclick={() => fileInput?.click()}
			aria-label="загрузить json с кроссвордом"
			title="загрузить json с кроссвордом"
		>
			<Upload />
			загрузить
		</Button>
		<Button
			variant="outline"
			size="sm"
			onclick={download}
			disabled={!arrangement}
			aria-label={failed ? 'не удалось собрать раскладку' : 'сохранить json с кроссвордом'}
			title={failed ? 'не удалось собрать раскладку' : 'сохранить json с кроссвордом'}
		>
			{#if failed}
				<TriangleAlert class="text-destructive" />
			{:else}
				<Download />
			{/if}
			сохранить
		</Button>
		<input
			bind:this={fileInput}
			type="file"
			accept="application/json,.json"
			class="hidden"
			onchange={loadFile}
		/>
	</div>

	<div class="min-h-0 flex-1 overflow-y-auto rounded-lg border">
		<div
			class="sticky top-0 z-10 flex items-center gap-2 border-b bg-background px-3 py-2 text-xs text-muted-foreground/60"
		>
			<span class="w-6 shrink-0 text-center">#</span>
			<span class="flex-[2] tabular-nums"> {filledCount} / 20 </span>
			<span class="flex-[3]"></span>
			<span class="w-6 shrink-0"></span>
		</div>
		{#each rows as row, i (i)}
			<div class="flex items-center gap-2 px-3 py-2 {i % 2 === 1 ? 'bg-muted/30' : ''}">
				<span
					class="w-6 shrink-0 text-center text-xs text-muted-foreground/50 tabular-nums">{i + 1}</span
				>
				<Textarea
					class="min-h-0 flex-[2] resize-none rounded-none border-0 px-0 py-1 text-sm leading-snug shadow-none placeholder:text-muted-foreground/40 focus-visible:ring-0"
					placeholder="слово"
					aria-label={`слово, строка ${i + 1}`}
					bind:value={rows[i].word}
				/>
				<Textarea
					class="min-h-0 flex-[3] resize-none rounded-none border-0 px-0 py-1 text-sm leading-snug text-muted-foreground shadow-none placeholder:text-muted-foreground/40 focus-visible:ring-0"
					placeholder="вопрос"
					aria-label={`вопрос, строка ${i + 1}`}
					bind:value={rows[i].question}
				/>
				<button
					type="button"
					onclick={() => removeRow(i)}
					aria-label={`удалить строку ${i + 1}`}
					title="удалить строку"
					class="flex w-6 shrink-0 items-center justify-center text-muted-foreground/40 hover:text-destructive"
				>
					<Trash2 class="size-3.5" />
				</button>
			</div>
		{/each}
	</div>
</main>
