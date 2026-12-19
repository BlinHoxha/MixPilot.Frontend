export interface paths {
    "/api/v1/capabilities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Capabilities_Get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/collections": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Collections_Search"];
        put?: never;
        post: operations["Collections_Create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/collections/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Collections_Get"];
        put: operations["Collections_Update"];
        post?: never;
        delete: operations["Collections_Delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/energy-curves/presets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EnergyCurves_Presets"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/energy-profiles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EnergyProfiles_Search"];
        put?: never;
        post: operations["EnergyProfiles_Create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/energy-profiles/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EnergyProfiles_Get"];
        put: operations["EnergyProfiles_Update"];
        post?: never;
        delete: operations["EnergyProfiles_Delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/energy-profiles/{id}/duplicate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["EnergyProfiles_Duplicate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/imports/csv": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Imports_Import"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/imports/rekordbox": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Imports_ImportRekordbox"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/insights/library/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Insights_Summary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/insights/library/tracks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Insights_Tracks"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/jobs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Jobs_Search"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/jobs/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Jobs_Get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/jobs/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Jobs_Cancel"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/live/next": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Live_Next"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me/profile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Profile_Get"];
        put: operations["Profile_Save"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets/{id}/explanation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["SetExplanations_Explain"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/set-generation-jobs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["SetGenerationJobs_Create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/set-intents": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["SetIntents_Interpret"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets/journeys": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Sets_Journeys"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets/eligibility": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Sets_Eligibility"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Sets_Get"];
        put?: never;
        post?: never;
        delete: operations["Sets_Delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Sets_Search"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets/{id}/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Sets_Health"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets/{id}/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Sets_Export"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets/{id}/positions/{position}/alternatives": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Sets_Alternatives"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets/{id}/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Sets_Versions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets/{id}/versions/{version}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Sets_Version"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets/{id}/versions/{version}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Sets_Approve"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets/generate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Sets_Generate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets/{id}/regenerate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["Sets_Regenerate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets/{id}/tracks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["Sets_Edit"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sets/{id}/name": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["Sets_Rename"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/tracks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Tracks_Search"];
        put?: never;
        post: operations["Tracks_Create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/tracks/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["Tracks_Get"];
        put: operations["Tracks_Update"];
        post?: never;
        delete: operations["Tracks_Delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        ApiProblemResponse: {
            type?: string;
            title?: string;
            /** Format: int32 */
            status?: number;
            detail?: string | null;
            instance?: string | null;
            code?: string;
            traceId?: string;
            errors?: {
                [key: string]: string[];
            } | null;
        };
        ApproveSetVersionRequest: {
            /** Format: int32 */
            expectedRevision?: number;
        };
        CapabilitiesResponse: {
            apiVersion?: string;
            enabledFeatures?: string[];
            plannedFeatures?: string[];
            /** Format: int32 */
            maximumPageSize?: number;
            /** Format: int32 */
            maximumCsvRows?: number;
            audioOperationsAvailable?: boolean;
            promptInterpretationAvailable?: boolean;
        };
        CapabilitiesResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["CapabilitiesResponse"];
            error?: string | null;
        };
        CitationResponse: {
            /** Format: uuid */
            documentId?: string;
            title?: string;
            excerpt?: string;
            sourceUri?: string | null;
            /** Format: int32 */
            chunkNumber?: number;
        };
        CollectionResponse: {
            /** Format: uuid */
            id?: string;
            /** Format: int32 */
            revision?: number;
            name?: string;
            trackIds?: string[];
        };
        CollectionResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["CollectionResponse"];
            error?: string | null;
        };
        CollectionResponsePageResponse: {
            items?: components["schemas"]["CollectionResponse"][];
            /** Format: int32 */
            pageNumber?: number;
            /** Format: int32 */
            pageSize?: number;
            /** Format: int32 */
            totalCount?: number;
            /** Format: int32 */
            readonly totalPages?: number;
        };
        CollectionResponsePageResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["CollectionResponsePageResponse"];
            error?: string | null;
        };
        CreateSetGenerationJobRequest: {
            name?: string | null;
            requirements?: components["schemas"]["SetRequirementsRequest"];
            prompt?: string | null;
            territory?: string | null;
        };
        CreateTrackRequest: {
            artist: string;
            title: string;
            version?: string;
            /** Format: int32 */
            durationSeconds?: number;
            /** Format: double */
            bpm?: number | null;
            musicalKey?: string | null;
            /** Format: int32 */
            energy?: number | null;
            genre?: string;
            mood?: string;
            hasVocals?: boolean | null;
            album?: string | null;
            label?: string | null;
            /** Format: date */
            releaseDate?: string | null;
            clearReleaseDate?: boolean;
            subgenre?: string | null;
            tags?: string[] | null;
            authorizationConfirmed?: boolean;
            keepDuplicate?: boolean;
        };
        CsvImportRequest: {
            csv: string;
            authorizationConfirmed?: boolean;
        };
        DuplicateEnergyProfileRequest: {
            name: string;
        };
        EditSetOriginRequest: {
            kind?: string;
            /** Format: int32 */
            position?: number | null;
            /** Format: int32 */
            predictedHealth?: number | null;
        };
        EditSetRequest: {
            /** Format: int32 */
            expectedRevision?: number;
            orderedTrackIds: string[];
            lockedTrackIds: string[];
            origin?: components["schemas"]["EditSetOriginRequest"];
        };
        EnergyCurvePresetResponse: {
            curve?: components["schemas"]["EnergyCurveType"];
            label?: string;
            exact?: boolean;
            points?: components["schemas"]["EnergyPointRequest"][];
        };
        EnergyCurvePresetResponseIReadOnlyListCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["EnergyCurvePresetResponse"][] | null;
            error?: string | null;
        };
        /** @enum {string} */
        EnergyCurveType: "gradualBuild" | "wave" | "peakAndCooldown" | "highEnergy" | "warmUp";
        EnergyPointRequest: {
            /** Format: double */
            at?: number;
            /** Format: double */
            energy?: number;
        };
        EnergyProfileResponse: {
            /** Format: uuid */
            id?: string;
            name?: string;
            points?: components["schemas"]["EnergyPointRequest"][];
            /** Format: int32 */
            revision?: number;
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            updatedAt?: string;
        };
        EnergyProfileResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["EnergyProfileResponse"];
            error?: string | null;
        };
        EnergyProfileResponsePageResponse: {
            items?: components["schemas"]["EnergyProfileResponse"][];
            /** Format: int32 */
            pageNumber?: number;
            /** Format: int32 */
            pageSize?: number;
            /** Format: int32 */
            totalCount?: number;
            /** Format: int32 */
            readonly totalPages?: number;
        };
        EnergyProfileResponsePageResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["EnergyProfileResponsePageResponse"];
            error?: string | null;
        };
        ExplainSetRequest: {
            question: string;
        };
        GenerateSetRequest: {
            name?: string | null;
            requirements: components["schemas"]["SetRequirementsRequest"];
            variant?: string | null;
        };
        GroundedAnswerResponse: {
            answer?: string;
            grounded?: boolean;
            provider?: string;
            citations?: components["schemas"]["CitationResponse"][];
        };
        ImportResponse: {
            /** Format: int32 */
            createdCount?: number;
            /** Format: int32 */
            skippedDuplicateCount?: number;
            createdTrackIds?: string[];
        };
        ImportResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["ImportResponse"];
            error?: string | null;
        };
        InsightActivityCounts: {
            /** Format: int32 */
            setsCreated?: number;
            /** Format: int32 */
            musicalVersionsCreated?: number;
            /** Format: int32 */
            subsequentMusicalVersionsCreated?: number;
            /** Format: int32 */
            firstApprovalsRecorded?: number;
        };
        InsightActivityResponse: {
            allTime?: components["schemas"]["InsightActivityCounts"];
            selectedPeriod?: components["schemas"]["InsightActivityCounts"];
        };
        InsightClassificationResponse: {
            /** Format: int32 */
            neverUsedCount?: number;
            /** Format: int32 */
            recentlyImportedNeverUsedCount?: number;
            /** Format: int32 */
            olderNeverUsedCount?: number;
            /** Format: int32 */
            forgottenCount?: number;
            /** Format: int32 */
            activeCount?: number;
        };
        InsightIntegrityResponse: {
            complete?: boolean;
            /** Format: int32 */
            unreadableCountedVersionCount?: number;
            unreadableSetIds?: string[];
            unreadableSetIdsTruncated?: boolean;
            unreadableReasons?: components["schemas"]["InsightUnreadableReasonsResponse"];
            provisionalResults?: string[];
            warningCodes?: string[];
        };
        InsightLibraryResponse: {
            /** Format: int32 */
            trackCount?: number;
            allTime?: components["schemas"]["InsightUsedFigures"];
            selectedPeriod?: components["schemas"]["InsightUsedFigures"];
        };
        InsightMetadataRanking: {
            items?: components["schemas"]["InsightMetadataValue"][];
            unspecified?: components["schemas"]["InsightUnspecified"];
        };
        InsightMetadataValue: {
            value?: string;
            allTime?: components["schemas"]["InsightMetricSet"];
            selectedPeriod?: components["schemas"]["InsightMetricSet"];
        };
        InsightMetricSet: {
            /** Format: int32 */
            appearances?: number;
            /** Format: int32 */
            distinctSets?: number;
            /** Format: int32 */
            distinctTracks?: number;
        };
        InsightMostUsedTrack: {
            /** Format: uuid */
            trackId?: string;
            artist?: string;
            title?: string;
            genre?: string;
            subgenre?: string;
            /** Format: int32 */
            allTimeSavedSetCount?: number;
            /** Format: int32 */
            selectedPeriodSavedSetCount?: number | null;
            /** Format: date-time */
            lastSavedSetAt?: string | null;
        };
        InsightParametersResponse: {
            /** Format: int32 */
            forgottenDays?: number;
            /** Format: int32 */
            recentImportDays?: number;
            /** Format: int32 */
            top?: number | null;
        };
        InsightPeriodResponse: {
            isSelected?: boolean;
            /** Format: date-time */
            from?: string | null;
            /** Format: date-time */
            to?: string | null;
        };
        /** @enum {string} */
        InsightRankingBasis: "allTime" | "selectedPeriod";
        InsightRankingResponse: {
            basis?: components["schemas"]["InsightRankingBasis"];
            /** Format: int32 */
            minimumSavedSets?: number;
        };
        InsightSetsResponse: {
            /** Format: int32 */
            existingSetCount?: number;
            /** Format: int32 */
            inScopeSetCount?: number;
            /** Format: int32 */
            readableInScopeSetCount?: number;
            /** Format: int32 */
            approvedSetCount?: number;
            /** Format: int32 */
            selectedPeriodSetCount?: number | null;
        };
        InsightTrackResponse: {
            /** Format: uuid */
            trackId?: string;
            artist?: string;
            title?: string;
            version?: string;
            genre?: string;
            subgenre?: string;
            /** Format: date-time */
            importedAt?: string;
            status?: components["schemas"]["InsightTrackStatus"];
            recentlyImported?: boolean;
            /** Format: int32 */
            allTimeSavedSetCount?: number;
            /** Format: int32 */
            selectedPeriodSavedSetCount?: number | null;
            /** Format: date-time */
            lastSavedSetAt?: string | null;
        };
        InsightTrackResponsePageResponse: {
            items?: components["schemas"]["InsightTrackResponse"][];
            /** Format: int32 */
            pageNumber?: number;
            /** Format: int32 */
            pageSize?: number;
            /** Format: int32 */
            totalCount?: number;
            /** Format: int32 */
            readonly totalPages?: number;
        };
        /** @enum {string} */
        InsightTrackSort: "importedAt" | "allTimeSavedSetCount" | "selectedPeriodSavedSetCount" | "lastSavedSetAt" | "artist" | "title";
        /** @enum {string} */
        InsightTrackStatus: "neverUsed" | "forgotten" | "active";
        /** @enum {string} */
        InsightTrackStatusFilter: "all" | "neverUsed" | "recentlyImportedNeverUsed" | "olderNeverUsed" | "forgotten" | "active" | "used";
        InsightUnreadableReasonsResponse: {
            /** Format: int32 */
            invalidJson?: number;
            /** Format: int32 */
            missingTracks?: number;
            /** Format: int32 */
            invalidTrackId?: number;
            /** Format: int32 */
            missingCountedVersion?: number;
        };
        InsightUnspecified: {
            allTime?: components["schemas"]["InsightMetricSet"];
            selectedPeriod?: components["schemas"]["InsightMetricSet"];
        };
        InsightUsedFigures: {
            /** Format: int32 */
            usedTrackCount?: number;
            /** Format: double */
            utilization?: number;
        };
        /** @enum {string} */
        LibraryInsightScope: "eligible" | "approved";
        LibraryInsightTracksResponse: {
            /** Format: date-time */
            asOf?: string;
            basis?: string;
            scope?: components["schemas"]["LibraryInsightScope"];
            parameters?: components["schemas"]["InsightParametersResponse"];
            period?: components["schemas"]["InsightPeriodResponse"];
            integrity?: components["schemas"]["InsightIntegrityResponse"];
            warnings?: string[];
            tracks?: components["schemas"]["InsightTrackResponsePageResponse"];
        };
        LibraryInsightTracksResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["LibraryInsightTracksResponse"];
            error?: string | null;
        };
        LibraryInsightsSummaryResponse: {
            /** Format: date-time */
            asOf?: string;
            basis?: string;
            scope?: components["schemas"]["LibraryInsightScope"];
            parameters?: components["schemas"]["InsightParametersResponse"];
            period?: components["schemas"]["InsightPeriodResponse"];
            sets?: components["schemas"]["InsightSetsResponse"];
            library?: components["schemas"]["InsightLibraryResponse"];
            classification?: components["schemas"]["InsightClassificationResponse"];
            /** Format: int32 */
            unresolvedTrackReferenceCount?: number;
            activity?: components["schemas"]["InsightActivityResponse"];
            ranking?: components["schemas"]["InsightRankingResponse"];
            mostUsedTracks?: components["schemas"]["InsightMostUsedTrack"][];
            topArtists?: components["schemas"]["InsightMetadataRanking"];
            topGenres?: components["schemas"]["InsightMetadataRanking"];
            topSubgenres?: components["schemas"]["InsightMetadataRanking"];
            integrity?: components["schemas"]["InsightIntegrityResponse"];
            warnings?: string[];
        };
        LibraryInsightsSummaryResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["LibraryInsightsSummaryResponse"];
            error?: string | null;
        };
        LiveNextItemResponse: {
            /** Format: uuid */
            trackId?: string;
            artist?: string;
            title?: string;
            version?: string;
            /** Format: int32 */
            durationSeconds?: number;
            /** Format: double */
            bpm?: number | null;
            musicalKey?: string | null;
            /** Format: int32 */
            energy?: number | null;
            genre?: string;
            /** Format: double */
            score?: number;
            /** Format: double */
            transition?: number;
            keyReason?: string;
            reasons?: string[];
        };
        LiveNextRequest: {
            /** Format: uuid */
            currentTrackId: string;
            playedTrackIds: string[];
            energyDirection: string;
            /** Format: double */
            bpmWindow?: number;
            genre?: string | null;
            territory: string;
            /** Format: int32 */
            limit?: number;
        };
        LiveNextResponse: {
            /** Format: uuid */
            currentTrackId?: string;
            energyDirection?: string;
            /** Format: int32 */
            eligibleCount?: number;
            items?: components["schemas"]["LiveNextItemResponse"][];
            directionFallback?: boolean;
        };
        LiveNextResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["LiveNextResponse"];
            error?: string | null;
        };
        /** @enum {string} */
        OrderDirection: "asc" | "desc";
        /** @enum {string} */
        PlanningMode: "planning" | "mixable";
        ProblemDetails: {
            type?: string | null;
            title?: string | null;
            /** Format: int32 */
            status?: number | null;
            detail?: string | null;
            instance?: string | null;
        } & {
            [key: string]: unknown;
        };
        ProfileResponse: {
            /** Format: int32 */
            revision?: number;
            displayName?: string;
            preferredGenre?: string;
            /** Format: double */
            minBpm?: number;
            /** Format: double */
            maxBpm?: number;
            preferVocals?: boolean | null;
        };
        ProfileResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["ProfileResponse"];
            error?: string | null;
        };
        /** @enum {string} */
        RediscoveryCategoryType: "neverUsed" | "recentlyImported" | "forgotten" | "underused";
        /** @enum {string} */
        RediscoveryReasonType: "unreadableHistory" | "noMatchingTracks" | "constraintsPreventIt" | "healthProtection";
        RediscoveryRequest: {
            categories: components["schemas"]["RediscoveryCategoryType"][];
            scope?: components["schemas"]["LibraryInsightScope"];
            /** Format: int32 */
            forgottenDays?: number;
            /** Format: int32 */
            recentImportDays?: number;
        };
        RediscoveryResponse: {
            status?: components["schemas"]["RediscoveryStatusType"];
            reason?: components["schemas"]["RediscoveryReasonType"];
            basis?: string;
            message?: string;
            /** Format: int32 */
            matchingEligibleTracks?: number;
            /** Format: int32 */
            selectedTracks?: number;
            /** Format: int32 */
            healthScore?: number | null;
            /** Format: int32 */
            ordinaryHealthScore?: number | null;
        };
        /** @enum {string} */
        RediscoveryStatusType: "applied" | "notApplied";
        RegenerateSetRequest: {
            /** Format: int32 */
            expectedRevision?: number;
            requirements: components["schemas"]["SetRequirementsRequest"];
        };
        RekordboxImportResponse: {
            /** Format: int32 */
            createdCount?: number;
            /** Format: int32 */
            skippedDuplicateCount?: number;
            /** Format: int32 */
            skippedInvalidCount?: number;
            /** Format: int32 */
            missingBpmCount?: number;
            /** Format: int32 */
            missingKeyCount?: number;
            /** Format: int32 */
            missingEnergyCount?: number;
            createdTrackIds?: string[];
        };
        RekordboxImportResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["RekordboxImportResponse"];
            error?: string | null;
        };
        RenameSetRequest: {
            name: string;
            /** Format: int32 */
            expectedRevision?: number;
        };
        RightsResponse: {
            canReference?: boolean;
            canAnalyze?: boolean;
            canStream?: boolean;
            canDownload?: boolean;
            canTempoShift?: boolean;
            canKeyShift?: boolean;
            canMix?: boolean;
            canExportAudio?: boolean;
            canPublish?: boolean;
            territories?: string[];
            /** Format: date-time */
            licenseStart?: string | null;
            /** Format: date-time */
            licenseEnd?: string | null;
        };
        SaveCollectionRequest: {
            name: string;
            trackIds: string[];
            /** Format: int32 */
            expectedRevision?: number;
        };
        SaveEnergyProfileRequest: {
            name: string;
            points: components["schemas"]["EnergyPointRequest"][];
            /** Format: int32 */
            expectedRevision?: number;
        };
        SaveProfileRequest: {
            displayName: string;
            preferredGenre?: string;
            /** Format: double */
            minBpm?: number;
            /** Format: double */
            maxBpm?: number;
            preferVocals?: boolean | null;
            /** Format: int32 */
            expectedRevision?: number;
        };
        SetAlternativeResponse: {
            /** Format: uuid */
            trackId?: string;
            artist?: string;
            title?: string;
            version?: string;
            /** Format: int32 */
            durationSeconds?: number;
            /** Format: double */
            bpm?: number | null;
            musicalKey?: string | null;
            /** Format: int32 */
            energy?: number | null;
            genre?: string | null;
            /** Format: double */
            score?: number;
            /** Format: double */
            transition?: number;
            /** Format: double */
            energyFit?: number;
            /** Format: double */
            durationFit?: number;
            reasons?: string[];
            /** Format: int32 */
            healthScore?: number | null;
            /** Format: int32 */
            healthDelta?: number | null;
        };
        SetAlternativesResponse: {
            /** Format: uuid */
            setId?: string;
            /** Format: int32 */
            version?: number;
            /** Format: int32 */
            position?: number;
            /** Format: uuid */
            currentTrackId?: string;
            items?: components["schemas"]["SetAlternativeResponse"][];
            current?: components["schemas"]["SetAlternativeResponse"];
        };
        SetAlternativesResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["SetAlternativesResponse"];
            error?: string | null;
        };
        SetEligibilityResponse: {
            /** Format: int32 */
            libraryCount?: number;
            steps?: components["schemas"]["SetEligibilityStep"][];
            /** Format: int32 */
            eligibleCount?: number;
            blockingFilter?: string | null;
        };
        SetEligibilityResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["SetEligibilityResponse"];
            error?: string | null;
        };
        SetEligibilityStep: {
            filter?: string;
            description?: string;
            /** Format: int32 */
            remainingCount?: number;
        };
        SetExplanationResponse: {
            /** Format: uuid */
            setId?: string;
            /** Format: int32 */
            version?: number;
            explanation?: components["schemas"]["GroundedAnswerResponse"];
        };
        SetExplanationResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["SetExplanationResponse"];
            error?: string | null;
        };
        /** @enum {string} */
        SetExportFormat: "m3u8" | "rekordbox";
        SetExportResponse: {
            /** Format: uuid */
            setId?: string;
            /** Format: int32 */
            version?: number;
            format?: components["schemas"]["SetExportFormat"];
            fileName?: string;
            mediaType?: string;
            content?: string;
            /** Format: int32 */
            includedCount?: number;
            skippedTracks?: components["schemas"]["SetExportSkippedTrack"][];
        };
        SetExportResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["SetExportResponse"];
            error?: string | null;
        };
        SetExportSkippedTrack: {
            /** Format: int32 */
            position?: number;
            /** Format: uuid */
            trackId?: string;
            artist?: string;
            title?: string;
        };
        SetGenerationJobResponse: {
            /** Format: uuid */
            id?: string;
            kind?: string;
            status?: string;
            /** Format: int32 */
            progress?: number;
            errorCode?: string | null;
            /** Format: uuid */
            resultSetId?: string | null;
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            updatedAt?: string;
            correlationId?: string;
        };
        SetGenerationJobResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["SetGenerationJobResponse"];
            error?: string | null;
        };
        SetGenerationJobResponsePageResponse: {
            items?: components["schemas"]["SetGenerationJobResponse"][];
            /** Format: int32 */
            pageNumber?: number;
            /** Format: int32 */
            pageSize?: number;
            /** Format: int32 */
            totalCount?: number;
            /** Format: int32 */
            readonly totalPages?: number;
        };
        SetGenerationJobResponsePageResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["SetGenerationJobResponsePageResponse"];
            error?: string | null;
        };
        SetHealthResponse: {
            /** Format: uuid */
            setId?: string;
            /** Format: int32 */
            version?: number;
            /** Format: int32 */
            score?: number | null;
            grade?: string | null;
            weights?: components["schemas"]["SetHealthWeightsResponse"];
            subScores?: components["schemas"]["SetHealthSubScoreResponse"][];
            transitions?: components["schemas"]["SetHealthTransitionResponse"][];
            warnings?: string[];
            tracks?: components["schemas"]["SetHealthTrackResponse"][];
        };
        SetHealthResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["SetHealthResponse"];
            error?: string | null;
        };
        SetHealthSubScoreResponse: {
            name?: string;
            /** Format: int32 */
            score?: number | null;
            /** Format: int32 */
            weight?: number;
            explanation?: string;
        };
        SetHealthTrackResponse: {
            /** Format: int32 */
            position?: number;
            /** Format: uuid */
            trackId?: string;
            /** Format: int32 */
            energy?: number | null;
            /** Format: double */
            targetEnergy?: number;
        };
        SetHealthTransitionResponse: {
            /** Format: int32 */
            position?: number;
            /** Format: uuid */
            fromTrackId?: string;
            /** Format: uuid */
            toTrackId?: string;
            fromKey?: string | null;
            toKey?: string | null;
            /** Format: double */
            harmonic?: number | null;
            keyReason?: string;
            /** Format: double */
            bpmDelta?: number | null;
            /** Format: double */
            bpm?: number | null;
            /** Format: int32 */
            energyDelta?: number | null;
            /** Format: double */
            transition?: number;
            flags?: string[];
        };
        SetHealthWeightsResponse: {
            /** Format: int32 */
            harmonic?: number;
            /** Format: int32 */
            energy?: number;
            /** Format: int32 */
            bpm?: number;
            /** Format: int32 */
            diversity?: number;
        };
        SetIntentRequest: {
            prompt: string;
            territory: string;
        };
        SetIntentResponse: {
            requirements?: components["schemas"]["SetRequirementsRequest"];
            assumptions?: string[];
            unresolved?: string[];
            provider?: string;
            model?: string | null;
        };
        SetIntentResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["SetIntentResponse"];
            error?: string | null;
        };
        SetJourneyResponse: {
            variant?: string;
            label?: string;
            description?: string;
            tracks?: components["schemas"]["SetTrackResponse"][];
            /** Format: int32 */
            durationSeconds?: number;
            warnings?: string[];
            /** Format: int32 */
            healthScore?: number | null;
            healthGrade?: string | null;
            subScores?: components["schemas"]["SetHealthSubScoreResponse"][];
            /** Format: double */
            overlapWithBest?: number;
            notes?: string[];
            rediscovery?: components["schemas"]["RediscoveryResponse"];
        };
        SetJourneysResponse: {
            drafts?: components["schemas"]["SetJourneyResponse"][];
        };
        SetJourneysResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["SetJourneysResponse"];
            error?: string | null;
        };
        SetRequirementsRequest: {
            /** Format: int32 */
            durationSeconds?: number;
            /** Format: double */
            minBpm?: number;
            /** Format: double */
            maxBpm?: number;
            genre?: string | null;
            mood?: string | null;
            hasVocals?: boolean | null;
            energyCurve?: components["schemas"]["EnergyCurveType"];
            energyTargets?: components["schemas"]["EnergyPointRequest"][] | null;
            /** Format: uuid */
            energyProfileId?: string | null;
            rediscovery?: components["schemas"]["RediscoveryRequest"];
            mode?: components["schemas"]["PlanningMode"];
            territory: string;
            excludedTrackIds: string[];
        };
        SetResponse: {
            /** Format: uuid */
            id?: string;
            name?: string;
            /** Format: int32 */
            revision?: number;
            /** Format: int32 */
            version?: number;
            requirements?: components["schemas"]["SetRequirementsRequest"];
            /** Format: int32 */
            durationSeconds?: number;
            tracks?: components["schemas"]["SetTrackResponse"][];
            warnings?: string[];
            /** Format: date-time */
            updatedAt?: string;
            status?: components["schemas"]["SetVersionStatus"];
            /** Format: int32 */
            approvedVersion?: number | null;
            origin?: components["schemas"]["VersionOriginResponse"];
            rediscovery?: components["schemas"]["RediscoveryResponse"];
        };
        SetResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["SetResponse"];
            error?: string | null;
        };
        SetSummaryResponse: {
            /** Format: uuid */
            id?: string;
            name?: string;
            /** Format: int32 */
            revision?: number;
            /** Format: date-time */
            updatedAt?: string;
        };
        SetSummaryResponsePageResponse: {
            items?: components["schemas"]["SetSummaryResponse"][];
            /** Format: int32 */
            pageNumber?: number;
            /** Format: int32 */
            pageSize?: number;
            /** Format: int32 */
            totalCount?: number;
            /** Format: int32 */
            readonly totalPages?: number;
        };
        SetSummaryResponsePageResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["SetSummaryResponsePageResponse"];
            error?: string | null;
        };
        SetTrackResponse: {
            /** Format: int32 */
            position?: number;
            /** Format: uuid */
            trackId?: string;
            artist?: string;
            title?: string;
            version?: string;
            /** Format: int32 */
            durationSeconds?: number;
            /** Format: double */
            bpm?: number | null;
            musicalKey?: string | null;
            /** Format: int32 */
            energy?: number | null;
            source?: components["schemas"]["SourceType"];
            availability?: string;
            isLocked?: boolean;
            /** Format: double */
            compatibility?: number;
            reasons?: string[];
            rights?: components["schemas"]["RightsResponse"];
            rediscovery?: components["schemas"]["RediscoveryCategoryType"];
        };
        SetVersionResponse: {
            /** Format: int32 */
            version?: number;
            /** Format: date-time */
            createdAt?: string;
            origin?: components["schemas"]["VersionOriginResponse"];
            status?: components["schemas"]["SetVersionStatus"];
            /** Format: date-time */
            approvedAt?: string | null;
        };
        SetVersionResponseIReadOnlyListCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["SetVersionResponse"][] | null;
            error?: string | null;
        };
        /** @enum {string} */
        SetVersionStatus: "draft" | "approved" | "superseded";
        /** @enum {string} */
        SourceType: "myLibrary" | "externalReference" | "licensedCatalog" | "platformOriginal";
        /** @enum {string} */
        TrackMissingField: "energy" | "bpm" | "key";
        TrackResponse: {
            /** Format: uuid */
            id?: string;
            /** Format: int32 */
            revision?: number;
            artist?: string;
            title?: string;
            version?: string;
            /** Format: int32 */
            durationSeconds?: number;
            /** Format: double */
            bpm?: number | null;
            musicalKey?: string | null;
            /** Format: int32 */
            energy?: number | null;
            genre?: string;
            mood?: string;
            hasVocals?: boolean | null;
            source?: components["schemas"]["SourceType"];
            availability?: string;
            sourceUrl?: string | null;
            rights?: components["schemas"]["RightsResponse"];
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            updatedAt?: string;
            album?: string;
            label?: string;
            /** Format: date */
            releaseDate?: string | null;
            subgenre?: string;
            tags?: string[];
        };
        TrackResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["TrackResponse"];
            error?: string | null;
        };
        TrackResponsePageResponse: {
            items?: components["schemas"]["TrackResponse"][];
            /** Format: int32 */
            pageNumber?: number;
            /** Format: int32 */
            pageSize?: number;
            /** Format: int32 */
            totalCount?: number;
            /** Format: int32 */
            readonly totalPages?: number;
        };
        TrackResponsePageResponseCommonResult: {
            succeeded?: boolean;
            data?: components["schemas"]["TrackResponsePageResponse"];
            error?: string | null;
        };
        /** @enum {string} */
        TrackSort: "title" | "artist" | "bpm" | "createdAt" | "releaseDate";
        UpdateTrackRequest: {
            artist: string;
            title: string;
            version?: string;
            /** Format: int32 */
            durationSeconds?: number;
            /** Format: double */
            bpm?: number | null;
            musicalKey?: string | null;
            /** Format: int32 */
            energy?: number | null;
            genre?: string;
            mood?: string;
            hasVocals?: boolean | null;
            album?: string | null;
            label?: string | null;
            /** Format: date */
            releaseDate?: string | null;
            clearReleaseDate?: boolean;
            subgenre?: string | null;
            tags?: string[] | null;
            /** Format: int32 */
            expectedRevision?: number;
            keepDuplicate?: boolean;
        };
        ValidationProblemDetails: {
            type?: string | null;
            title?: string | null;
            /** Format: int32 */
            status?: number | null;
            detail?: string | null;
            instance?: string | null;
            errors?: {
                [key: string]: string[];
            };
        } & {
            [key: string]: unknown;
        };
        VersionOriginResponse: {
            kind?: string;
            variant?: string | null;
            /** Format: int32 */
            position?: number | null;
            /** Format: int32 */
            predictedHealth?: number | null;
            /** Format: int32 */
            actualHealth?: number | null;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    Capabilities_Get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CapabilitiesResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Collections_Search: {
        parameters: {
            query?: {
                PageNumber?: number;
                PageSize?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CollectionResponsePageResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Collections_Create: {
        parameters: {
            query?: never;
            header?: {
                /** @description Optional owner-scoped retry key (1-100 letters, digits, underscores or hyphens). */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["SaveCollectionRequest"];
                "text/json": components["schemas"]["SaveCollectionRequest"];
                "application/*+json": components["schemas"]["SaveCollectionRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CollectionResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Collections_Get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CollectionResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Collections_Update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["SaveCollectionRequest"];
                "text/json": components["schemas"]["SaveCollectionRequest"];
                "application/*+json": components["schemas"]["SaveCollectionRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CollectionResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Collections_Delete: {
        parameters: {
            query?: {
                expectedRevision?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    EnergyCurves_Presets: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EnergyCurvePresetResponseIReadOnlyListCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    EnergyProfiles_Search: {
        parameters: {
            query?: {
                PageNumber?: number;
                PageSize?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EnergyProfileResponsePageResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    EnergyProfiles_Create: {
        parameters: {
            query?: never;
            header?: {
                /** @description Optional owner-scoped retry key (1-100 letters, digits, underscores or hyphens). */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["SaveEnergyProfileRequest"];
                "text/json": components["schemas"]["SaveEnergyProfileRequest"];
                "application/*+json": components["schemas"]["SaveEnergyProfileRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EnergyProfileResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    EnergyProfiles_Get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EnergyProfileResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    EnergyProfiles_Update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["SaveEnergyProfileRequest"];
                "text/json": components["schemas"]["SaveEnergyProfileRequest"];
                "application/*+json": components["schemas"]["SaveEnergyProfileRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EnergyProfileResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    EnergyProfiles_Delete: {
        parameters: {
            query?: {
                expectedRevision?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    EnergyProfiles_Duplicate: {
        parameters: {
            query?: never;
            header?: {
                /** @description Optional owner-scoped retry key (1-100 letters, digits, underscores or hyphens). */
                "Idempotency-Key"?: string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["DuplicateEnergyProfileRequest"];
                "text/json": components["schemas"]["DuplicateEnergyProfileRequest"];
                "application/*+json": components["schemas"]["DuplicateEnergyProfileRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EnergyProfileResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Imports_Import: {
        parameters: {
            query?: never;
            header?: {
                /** @description Optional owner-scoped retry key (1-100 letters, digits, underscores or hyphens). */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["CsvImportRequest"];
                "text/json": components["schemas"]["CsvImportRequest"];
                "application/*+json": components["schemas"]["CsvImportRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ImportResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Imports_ImportRekordbox: {
        parameters: {
            query?: {
                authorizationConfirmed?: boolean;
            };
            header?: {
                /** @description Optional owner-scoped retry key (1-100 letters, digits, underscores or hyphens). */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/xml": string;
                "text/xml": string;
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RekordboxImportResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Request body exceeds 16 MiB */
            413: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Insights_Summary: {
        parameters: {
            query?: {
                Top?: number;
                From?: string;
                To?: string;
                Scope?: components["schemas"]["LibraryInsightScope"];
                ForgottenDays?: number;
                RecentImportDays?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LibraryInsightsSummaryResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Insights_Tracks: {
        parameters: {
            query?: {
                PageNumber?: number;
                PageSize?: number;
                Status?: components["schemas"]["InsightTrackStatusFilter"];
                SortBy?: components["schemas"]["InsightTrackSort"];
                Direction?: components["schemas"]["OrderDirection"];
                From?: string;
                To?: string;
                Scope?: components["schemas"]["LibraryInsightScope"];
                ForgottenDays?: number;
                RecentImportDays?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LibraryInsightTracksResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Jobs_Search: {
        parameters: {
            query?: {
                PageNumber?: number;
                PageSize?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetGenerationJobResponsePageResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Jobs_Get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetGenerationJobResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Jobs_Cancel: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetGenerationJobResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Live_Next: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["LiveNextRequest"];
                "text/json": components["schemas"]["LiveNextRequest"];
                "application/*+json": components["schemas"]["LiveNextRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LiveNextResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Profile_Get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProfileResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Profile_Save: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["SaveProfileRequest"];
                "text/json": components["schemas"]["SaveProfileRequest"];
                "application/*+json": components["schemas"]["SaveProfileRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProfileResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    SetExplanations_Explain: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["ExplainSetRequest"];
                "text/json": components["schemas"]["ExplainSetRequest"];
                "application/*+json": components["schemas"]["ExplainSetRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetExplanationResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description AI is disabled or its provider is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    SetGenerationJobs_Create: {
        parameters: {
            query?: never;
            header?: {
                /** @description Optional owner-scoped retry key (1-100 letters, digits, underscores or hyphens). */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["CreateSetGenerationJobRequest"];
                "text/json": components["schemas"]["CreateSetGenerationJobRequest"];
                "application/*+json": components["schemas"]["CreateSetGenerationJobRequest"];
            };
        };
        responses: {
            /** @description Accepted */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetGenerationJobResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    SetIntents_Interpret: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["SetIntentRequest"];
                "text/json": components["schemas"]["SetIntentRequest"];
                "application/*+json": components["schemas"]["SetIntentRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetIntentResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description AI is disabled or its provider is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Journeys: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["SetRequirementsRequest"];
                "text/json": components["schemas"]["SetRequirementsRequest"];
                "application/*+json": components["schemas"]["SetRequirementsRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetJourneysResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Eligibility: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["SetRequirementsRequest"];
                "text/json": components["schemas"]["SetRequirementsRequest"];
                "application/*+json": components["schemas"]["SetRequirementsRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetEligibilityResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Delete: {
        parameters: {
            query?: {
                expectedRevision?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Search: {
        parameters: {
            query?: {
                PageNumber?: number;
                PageSize?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetSummaryResponsePageResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Health: {
        parameters: {
            query?: {
                version?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetHealthResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Export: {
        parameters: {
            query: {
                format: string;
                version?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetExportResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Alternatives: {
        parameters: {
            query?: {
                limit?: number;
            };
            header?: never;
            path: {
                id: string;
                position: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetAlternativesResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Versions: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetVersionResponseIReadOnlyListCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Version: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                version: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Approve: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                version: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["ApproveSetVersionRequest"];
                "text/json": components["schemas"]["ApproveSetVersionRequest"];
                "application/*+json": components["schemas"]["ApproveSetVersionRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Generate: {
        parameters: {
            query?: never;
            header?: {
                /** @description Optional owner-scoped retry key (1-100 letters, digits, underscores or hyphens). */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["GenerateSetRequest"];
                "text/json": components["schemas"]["GenerateSetRequest"];
                "application/*+json": components["schemas"]["GenerateSetRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Regenerate: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["RegenerateSetRequest"];
                "text/json": components["schemas"]["RegenerateSetRequest"];
                "application/*+json": components["schemas"]["RegenerateSetRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Edit: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["EditSetRequest"];
                "text/json": components["schemas"]["EditSetRequest"];
                "application/*+json": components["schemas"]["EditSetRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Sets_Rename: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["RenameSetRequest"];
                "text/json": components["schemas"]["RenameSetRequest"];
                "application/*+json": components["schemas"]["RenameSetRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SetResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Tracks_Search: {
        parameters: {
            query?: {
                Search?: string;
                Genre?: string;
                Subgenre?: string;
                Tag?: string;
                MinBpm?: number;
                MaxBpm?: number;
                Missing?: components["schemas"]["TrackMissingField"];
                SortBy?: components["schemas"]["TrackSort"];
                Direction?: components["schemas"]["OrderDirection"];
                PageNumber?: number;
                PageSize?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrackResponsePageResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Tracks_Create: {
        parameters: {
            query?: never;
            header?: {
                /** @description Optional owner-scoped retry key (1-100 letters, digits, underscores or hyphens). */
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["CreateTrackRequest"];
                "text/json": components["schemas"]["CreateTrackRequest"];
                "application/*+json": components["schemas"]["CreateTrackRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrackResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Tracks_Get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrackResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Tracks_Update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["UpdateTrackRequest"];
                "text/json": components["schemas"]["UpdateTrackRequest"];
                "application/*+json": components["schemas"]["UpdateTrackRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TrackResponseCommonResult"];
                };
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
    Tracks_Delete: {
        parameters: {
            query?: {
                expectedRevision?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Request validation failed */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Authentication required */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Permission denied */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Resource not found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Revision or resource conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Domain constraints not satisfied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
            /** @description Unexpected server error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ApiProblemResponse"];
                };
            };
        };
    };
}
