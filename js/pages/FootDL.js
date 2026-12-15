import {
    assignSlugsAndHashes,
    describeCsvSource,
    embed,
    isPastRank,
    parseCsv,
} from '../util.js';
import Spinner from '../components/Spinner.js';

const remoteCsv = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vS4hK8Pul9plvCZ0XYWEqQMFVEmPg50fsoUQeKg3Y6BuBEEiG8BE4UtmNxDG_xvgAZ_uZPXl5eptf5A/pub?gid=469171770&single=true&output=csv';

export default {
    components: { Spinner },
    template: `
        <main v-if="loading">
            <Spinner></Spinner>
        </main>
        <main v-else class="page-list">
            <div class="list-container">
                <table class="list" v-if="list.length > 0">
                    <tr v-for="(entry, index) in list" :key="entry.slug">
                        <td class="rank"><p class="type-label-lg">#{{ entry.rank }}</p></td>
                        <td class="level" :class="{ active: selected === index }">
                            <button @click="selectLevel(index)">
                                <img
                                    v-if="entry.difficulty"
                                    class="difficulty-icon"
                                    :src="'/assets/difficulty-icons/' + entry.difficulty + '.png'"
                                    :alt="entry.difficulty"
                                />
                                <div class="level-info">
                                    <span class="type-label-lg">{{ entry.name }}</span>
                                    <p class="type-label-sm">{{ entry.player || 'Unknown player' }}</p>
                                </div>
                            </button>
                        </td>
                    </tr>
                </table>
                <div v-else class="level footdl-empty">
                    <p>No verified foot completions were loaded.</p>
                </div>
            </div>
            <div class="level-container" v-if="entry">
                <div class="level">
                    <h1>{{ entry.name }}</h1>
                    <div class="level-authors">
                        <div class="type-title-sm">Player</div>
                        <p class="type-body"><span>{{ entry.player || 'Unknown' }}</span></p>

                        <template v-if="entry.notes">
                            <div class="type-title-sm">Notes</div>
                            <p class="type-body footdl-notes"><span>{{ entry.notes }}</span></p>
                        </template>

                        <div class="type-title-sm">Date</div>
                        <p class="type-body"><span>{{ entry.date || 'Unknown' }}</span></p>

                        <div class="type-title-sm">Verifier</div>
                        <p class="type-body"><span>{{ entry.verifier.toLowerCase() === 'y' ? 'Yes' : entry.verifier }}</span></p>
                    </div>
                    <iframe v-if="video" class="video" :src="video" frameborder="0"></iframe>
                    <div v-else-if="entry.video" class="video-placeholder" role="status">
                        <img v-if="isDiscordVideo" src="/assets/discord.svg" alt="" />
                        <div>
                            <p class="video-placeholder__title">{{ isDiscordVideo ? 'VIDEO HOSTED ON DISCORD' : 'VIDEO PREVIEW UNAVAILABLE' }}</p>
                            <p>{{ isDiscordVideo ? 'This run’s video is hosted in the pianoDL Discord server.' : 'This video can’t be previewed here.' }}</p>
                        </div>
                    </div>
                    <p class="video-caption type-label-sm">
                        <a v-if="entry.video" :href="entry.video" target="_blank" rel="noreferrer noopener">Video link</a>
                        <span v-if="entry.video"> • </span>
                        <button class="link-btn" @click="copyShareLink">{{ copied ? '✓ Copied link!' : 'Copy share link' }}</button>
                    </p>
                    <div class="victors-section" v-if="relatedEntries.length > 0">
                        <h2 class="type-title-lg">Other Victors</h2>
                        <table class="records">
                            <tr v-for="related in relatedEntries" :key="related.id">
                                <td class="achievement-rank">
                                    <p>#{{ related.rawRank || '—' }}</p>
                                </td>
                                <td class="user">
                                    <a v-if="related.video" :href="related.video" target="_blank" rel="noreferrer noopener" class="type-label-lg">{{ related.player || 'Unknown' }}</a>
                                    <p v-else class="type-label-lg">{{ related.player || 'Unknown' }}</p>
                                </td>
                                <td class="date">
                                    <p>{{ related.date || 'Unknown' }}</p>
                                </td>
                            </tr>
                        </table>
                    </div>
                </div>
            </div>
            <div class="meta-container">
                <div class="meta">
                    <p v-if="dataStatus" class="data-status" :class="'data-status--' + dataStatus.state" role="status">
                        {{ dataStatus.message }}
                    </p>
                    <p v-for="error in errors" :key="error" class="error">{{ error }}</p>
                    <p class="type-label-md">FootDL ranks levels beaten with feet</p>
                    <h3><a :href="remoteCsv" target="_blank" rel="noreferrer noopener">FootDL Spreadsheet</a></h3>
                </div>
            </div>
        </main>
    `,
    data: () => ({
        loading: true,
        list: [],
        allEntries: [],
        selected: 0,
        errors: [],
        copied: false,
        dataStatus: null,
        remoteCsv,
    }),
    watch: {
        '$route.params.entry'(slug) {
            this.selectByParam(slug);
        },
    },
    computed: {
        entry() {
            return this.list[this.selected] || null;
        },
        video() {
            return this.entry?.video ? embed(this.entry.video) : '';
        },
        isDiscordVideo() {
            if (!this.entry?.video) return false;
            try {
                const url = new URL(this.entry.video);
                return ['discord.com', 'www.discord.com'].includes(url.hostname.toLowerCase())
                    && url.pathname.startsWith('/channels/');
            } catch {
                return false;
            }
        },
        relatedEntries() {
            if (!this.entry) return [];

            const currentName = this.entry.name.trim().toLowerCase();
            return this.allEntries
                .filter((item) => item.id !== this.entry.id
                    && item.name.trim().toLowerCase() === currentName)
                .sort((a, b) => {
                    const dateA = a.date ? new Date(a.date) : new Date(0);
                    const dateB = b.date ? new Date(b.date) : new Date(0);
                    return dateA - dateB;
                });
        },
    },
    methods: {
        selectLevel(index) {
            this.selected = index;
            const entry = this.list[index];
            if (entry?.slug && this.$route.params.entry !== entry.slug) {
                this.$router.replace({ path: `/footdl/${entry.slug}` }).catch(() => {});
            }
        },
        selectByParam(param) {
            const query = String(param || '').trim().toLowerCase();
            if (!query || !this.list.length) return;
            let index = this.list.findIndex((item) => item.slug?.toLowerCase() === query);
            if (index === -1) index = this.list.findIndex((item) => item.hash?.toLowerCase() === query);
            if (index !== -1) this.selected = index;
        },
        async copyShareLink() {
            if (!this.entry?.slug) return;
            try {
                await navigator.clipboard.writeText(`${window.location.origin}/footdl/${encodeURIComponent(this.entry.slug)}`);
                this.copied = true;
                setTimeout(() => { this.copied = false; }, 2000);
            } catch (error) {
                console.warn('Failed to copy FootDL link:', error);
            }
        },
    },
    async mounted() {
        try {
            const response = await fetch(remoteCsv, { cache: 'no-store' });
            if (!response.ok) throw new Error(`FootDL CSV returned ${response.status}`);

            const rows = parseCsv(await response.text());
            const headers = (rows[0] || []).map((header) =>
                header.trim().replace(/^\uFEFF/, '').toLowerCase().replace(/\?/g, ''),
            );
            const findColumn = (names) => headers.findIndex((header) => names.includes(header));
            const columns = {
                rank: findColumn(['#', 'rank']),
                name: findColumn(['name', 'level name']),
                notes: findColumn(['notes']),
                player: findColumn(['player']),
                tag: findColumn(['column 1']),
                date: findColumn(['date']),
                video: findColumn(['player video', 'video link', 'video']),
                difficulty: findColumn(['difficulty']),
                verifier: findColumn(['verifier']),
            };
            if (columns.name < 0 || columns.player < 0 || columns.verifier < 0) {
                throw new Error('FootDL CSV is missing required columns.');
            }

            const getValue = (row, column, fallbackIndex) =>
                (row[column < 0 ? fallbackIndex : column] || '').trim();
            const entries = rows.slice(1).map((row, id) => {
                const rawRank = getValue(row, columns.rank, 0);
                return {
                    id,
                    rawRank,
                    name: getValue(row, columns.name, 1),
                    notes: getValue(row, columns.notes, 2),
                    player: getValue(row, columns.player, 3),
                    tag: getValue(row, columns.tag, 4),
                    date: getValue(row, columns.date, 5),
                    video: getValue(row, columns.video, 6),
                    difficulty: getValue(row, columns.difficulty, 7).replace(/\.png$/i, ''),
                    verifier: getValue(row, columns.verifier, 8),
                };
            }).filter((entry) => entry.name);

            this.allEntries = entries;
            this.list = assignSlugsAndHashes(entries
                .filter((entry) => !isPastRank(entry.rawRank, entry.tag)
                    && entry.verifier.toLowerCase() === 'y')
                .map((entry, index) => ({ ...entry, rank: index + 1 })));
            this.dataStatus = describeCsvSource([{
                source: 'published',
                checkedAt: new Date().toISOString(),
            }]);
            if (this.$route.params.entry) this.selectByParam(this.$route.params.entry);
        } catch (error) {
            console.error('Failed to load FootDL:', error);
            this.errors.push('Failed to load the FootDL list. Please try again later.');
            this.dataStatus = { state: 'warning', message: 'The published data could not be loaded.' };
        } finally {
            this.loading = false;
        }
    },
};
