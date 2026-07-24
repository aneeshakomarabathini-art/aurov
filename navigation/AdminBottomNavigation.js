import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const COLORS = {
    text: '#24314D',
    teal: '#008B8B',
    line: '#E2E8F0',
    white: '#FFFFFF',
};

export default function AdminBottomNavigation({
    navigation,
    active = 'Dashboard',
    onDashboardPress,
    onVenturesPress,
    onApprovalsPress,
    onVisitsPress,
    onBookingsPress,
}) {
    const tabs = [
        {
            label: 'Dashboard',
            icon: 'home',
            outline: 'home-outline',
            route: 'OperationsDashboard',
        },
        {
            label: 'Ventures',
            icon: 'business',
            outline: 'business-outline',
            route: 'OperationsVenture',
        },
        {
            label: 'Employees',
            icon: 'clipboard',
            outline: 'clipboard-outline',
            route: 'OperationManageEmployee',
        },
        {
            label: 'Visits',
            icon: 'location',
            outline: 'location-outline',
            route: 'OperationSiteVisitRequests',
        },
        {
            label: 'Bookings',
            icon: 'calendar',
            outline: 'calendar-outline',
            route: 'OperationAllBooking',
        },
    ];

    const getLineLeft = () => {
        if (active === 'Dashboard') return '4%';
        if (active === 'Ventures') return '24%';
        if (active === 'Approvals') return '44%';
        if (active === 'Visits') return '64%';
        if (active === 'Bookings') return '84%';
        return '4%';
    };

    const handlePress = tab => {
        if (tab.label === active) {
            if (tab.label === 'Dashboard') onDashboardPress?.();
            if (tab.label === 'Ventures') onVenturesPress?.();
            if (tab.label === 'Approvals') onApprovalsPress?.();
            if (tab.label === 'Visits') onVisitsPress?.();
            if (tab.label === 'Bookings') onBookingsPress?.();
            return;
        }

        navigation?.navigate?.(tab.route);
    };

    return (
        <View style={styles.bottomNav}>
            <View style={[styles.activeLine, { left: getLineLeft() }]} />

            {tabs.map(tab => {
                const isActive = active === tab.label;

                return (
                    <TouchableOpacity
                        key={tab.label}
                        activeOpacity={0.85}
                        style={styles.tabItem}
                        onPress={() => handlePress(tab)}
                    >
                        <Ionicons
                            name={isActive ? tab.icon : tab.outline}
                            size={24}
                            color={isActive ? COLORS.teal : COLORS.text}
                        />

                        <Text
                            style={[
                                styles.tabLabel,
                                isActive && {
                                    color: COLORS.teal,
                                    fontWeight: '800',
                                },
                            ]}
                            numberOfLines={1}
                        >
                            {tab.label}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    bottomNav: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: Platform.OS === 'ios' ? 86 : 78,
        backgroundColor: COLORS.white,
        borderTopWidth: 1,
        borderTopColor: COLORS.line,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingBottom: Platform.OS === 'ios' ? 18 : 8,
        shadowColor: '#0B1F3D',
        shadowOpacity: 0.12,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: -4 },
        elevation: 10,
    },

    activeLine: {
        position: 'absolute',
        top: 0,
        width: 48,
        height: 4,
        borderRadius: 3,
        backgroundColor: COLORS.teal,
    },

    tabItem: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 8,
    },

    tabLabel: {
        marginTop: 3,
        color: COLORS.text,
        fontSize: 10.2,
        fontWeight: '600',
    },
});