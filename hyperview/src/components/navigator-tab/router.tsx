import * as NavigatorService from 'hyperview/src/services/navigator';
import type {
  ParamListBase,
  RouterConfigOptions,
} from '@react-navigation/routers';
import type { RouterRenameOptions, TabOptions } from './types';
import type { TabNavigationState } from '@react-navigation/native';
import { TabRouter } from '@react-navigation/native';

export const Router = (options: TabOptions): ReturnType<typeof TabRouter> => {
  const router = TabRouter(options);

  return {
    ...router,

    getStateForAction(
      state: TabNavigationState<ParamListBase>,
      action: Parameters<typeof router.getStateForAction>[1],
      routerOptions: RouterConfigOptions,
    ) {
      return router.getStateForAction(
        state,
        NavigatorService.expandNestedNavigate(state, action, targetId =>
          NavigatorService.findPathFromDom(
            options.getDoc?.(),
            options.id,
            targetId,
          ),
        ),
        routerOptions,
      );
    },

    getStateForRouteNamesChange(
      state: TabNavigationState<ParamListBase>,
      routerOptions: RouterRenameOptions,
    ) {
      const { routeParamList, routeNames } = routerOptions;
      /**
       * Ignore route key changes where the mounted route already shows the target URL
       */
      const routeKeyChanges = routerOptions.routeKeyChanges.filter(
        name =>
          NavigatorService.getRouteUrl(
            state.routes.find(route => route.name === name)?.params,
            options.entrypointUrl,
          ) !==
          NavigatorService.getRouteUrl(
            routeParamList[name],
            options.entrypointUrl,
          ),
      );
      const routeNamesChanged =
        state.routeNames.length !== routeNames.length ||
        state.routeNames.some(
          (routeName, index) => routeName !== routeNames[index],
        );
      if (!routeNamesChanged && !routeKeyChanges.length) {
        return state;
      }
      const nextState = router.getStateForRouteNamesChange(state, {
        ...routerOptions,
        routeKeyChanges: [],
      });
      return {
        ...nextState,
        routes: nextState.routes.map(route => {
          if (!routeKeyChanges.includes(route.name)) {
            return route;
          }
          return {
            ...route,
            params: { ...route.params, ...routeParamList[route.name] },
          };
        }),
      };
    },
  };
};
